// Prepares the light versions of the photos of public/produits, one per size of screen: npm run photos
// To replace a photo, give the new file a new name: phones keep these files for a year.
import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { READY } from '../src/content/photos.js';

const PHOTOS = fileURLToPath(new URL('../public/produits', import.meta.url));
const names = readdirSync(PHOTOS).filter((f) => f.endsWith('.webp'));
for (const width of READY) {
    const folder = join(PHOTOS, String(width));
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder);
    const sizes = await Promise.all(names.map(async (name) => (await sharp(join(PHOTOS, name)).resize(width).webp({ quality: 72, effort: 6 }).toFile(join(folder, name))).size));
    console.log(`${width} px : ${names.length} photos, ${Math.round(sizes.reduce((t, s) => t + s, 0) / 1024)} Ko`);
}
console.log(`Originaux : ${Math.round(names.reduce((t, f) => t + statSync(join(PHOTOS, f)).size, 0) / 1024)} Ko`);
