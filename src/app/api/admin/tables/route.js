import { handler, ok, requireManager, HttpError } from '@/lib/api';
import { from, insert, many } from '@/lib/db';

export const GET = handler(async () => {
    await requireManager();
    return ok((await many(from('tables').select())).sort((a, b) => a.number.localeCompare(b.number, 'fr', { numeric: true })));
});

export const POST = handler(async (request) => {
    await requireManager();
    const number = String((await request.json()).number || '').trim().slice(0, 20);
    if (!number) throw new HttpError(400, 'Indiquez le numéro ou le nom de la table.');
    try {
        return ok(await insert('tables', { number }), 201);
    } catch (error) {
        throw error.duplicate ? new HttpError(409, `La table ${number} existe déjà.`) : error;
    }
});
