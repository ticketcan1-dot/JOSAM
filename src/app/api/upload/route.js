import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { handler, ok, requireManager, HttpError } from '@/lib/api';
import { supabase } from '@/lib/db';

const MAX = 4 * 1024 * 1024; // the browser already reduces photos before sending them

// Photos go to the public folder « josam » of Supabase Storage.
export const POST = handler(async (request) => {
    await requireManager();
    const file = (await request.formData()).get('file');
    if (!file || typeof file === 'string') throw new HttpError(400, 'Aucune photo reçue.');
    if (file.size > MAX) throw new HttpError(413, 'Photo trop lourde.');

    let data;
    try {
        data = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50e6 })
            .rotate()
            .resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 88 })
            .toBuffer();
    } catch {
        throw new HttpError(415, 'Ce fichier n’est pas une photo lisible (JPG, PNG ou WebP).');
    }
    const folder = supabase().storage.from('josam'), name = `${randomUUID()}.webp`;
    const { error } = await folder.upload(name, data, { contentType: 'image/webp', cacheControl: '31536000' });
    if (error) throw error;
    return ok({ url: folder.getPublicUrl(name).data.publicUrl }, 201);
});
