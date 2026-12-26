import { handler, ok, requireManager, HttpError } from '@/lib/api';
import { flag, refreshMenu, text } from '@/lib/crud';
import { from, isId, run, update } from '@/lib/db';
import { SCENES } from '@/content/film';

const FIELDS = { name: text, description: text, address: text, city: text, phone: text, currency: text, openingHours: text, instagram: text, acceptsOrders: flag };
const FRAME = { x: [0, 100, 50], y: [0, 100, 50], z: [1, 3, 1] };

const view = ({ cafe, owner }) => ({ owner, cafe: { ...Object.fromEntries([...Object.keys(FIELDS), 'filmDishes', 'featured', 'photos'].map((key) => [key, cafe[key]])) } });

/** Every product named by the home page must exist. */
async function known(ids, message) {
    const wanted = [...new Set(ids)];
    if (!wanted.every(isId)) throw new HttpError(400, message);
    if (wanted.length && (await run(from('dishes').select('id').in('id', wanted))).length !== wanted.length) throw new HttpError(400, message);
    return wanted;
}

export const GET = handler(async () => ok(view(await requireManager())));

export const PATCH = handler(async (request) => {
    const found = await requireManager();
    const body = await request.json();
    const data = Object.fromEntries(Object.entries(FIELDS).filter(([key]) => Object.hasOwn(body, key)).map(([key, clean]) => [key, clean(body[key])]));
    if (data.name === '' || data.currency === '') throw new HttpError(400, 'Le nom et la monnaie sont obligatoires.');
    if (body.filmDishes) {
        data.filmDishes = Object.fromEntries(SCENES.map((s) => [s.key, body.filmDishes[s.key]]).filter(([, dish]) => dish));
        await known(Object.values(data.filmDishes), 'Un produit du film n’existe plus.');
    }
    if (body.featured) data.featured = await known(body.featured.slice(0, 24), 'Un produit choisi n’existe plus.');
    if (body.photos) {
        const { url, ...frame } = body.photos.lieu || {};
        data.photos = url ? { lieu: { url: text(url), ...Object.fromEntries(Object.entries(FRAME).map(([key, [low, high, usual]]) => [key, Math.min(high, Math.max(low, Number(frame[key] ?? usual) || low))])) } } : {};
    }
    const cafe = await update('settings', 1, data);
    refreshMenu();
    return ok(view({ ...found, cafe }));
});
