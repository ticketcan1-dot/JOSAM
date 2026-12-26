import { from, isId, one, run } from '@/lib/db';
import { HttpError } from '@/lib/api';

const num = (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));
const whole = (v) => { const n = num(v); return n === null ? null : Math.max(0, Math.round(n)); };
const list = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map((s) => String(s).trim()).filter(Boolean).slice(0, 40);
const text = (v) => String(v ?? '').trim();

/** Turns the admin form into a clean product. The price can wait: the product is then shown, but not sold. */
export async function normalizeDish(body, { partial = false } = {}) {
    const data = {};
    const has = (key) => Object.hasOwn(body || {}, key);

    for (const key of ['name', 'description', 'image']) if (has(key)) data[key] = text(body[key]);
    if (has('isActive')) data.isActive = Boolean(body.isActive);
    if (has('position')) data.position = whole(body.position) ?? 0;
    if (has('price')) {
        data.price = num(body.price);
        if (data.price === null ? text(body.price) : !(data.price >= 0 && data.price < 1e6)) throw new HttpError(400, 'Indiquez un prix, ou laissez la case vide.');
    }
    if (has('prepTime')) data.prepTime = whole(body.prepTime);
    if (has('calories')) data.calories = whole(body.calories);
    if (has('images')) data.images = list(body.images).slice(0, 12);
    if (has('allergens')) data.allergens = list(body.allergens);
    if (has('tags')) data.tags = list(body.tags);
    if (has('sizes')) {
        data.sizes = (body.sizes || []).filter((s) => text(s?.name)).map((s) => ({ name: text(s.name), price: num(s.price) ?? 0 }));
        if (new Set(data.sizes.map((s) => s.name)).size !== data.sizes.length) throw new HttpError(400, 'Deux tailles portent le même nom.');
    }
    if (has('ingredients')) {
        data.ingredients = (body.ingredients || []).map((i) => (typeof i === 'string' ? { name: i } : i))
            .filter((i) => text(i?.name)).map((i) => ({ name: text(i.name), quantity: text(i.quantity) }));
    }
    if (has('collection')) {
        data.collection = body.collection || null;
        if (data.collection && !(isId(data.collection) && await one(from('collections').select('id').eq('id', data.collection)))) throw new HttpError(400, 'Cette collection n’existe plus.');
    }
    if (has('supplements')) {
        data.supplements = [...new Set((body.supplements || []).map(String))];
        const found = data.supplements.every(isId) && data.supplements.length ? await run(from('supplements').select('id').in('id', data.supplements)) : [];
        if (found.length !== data.supplements.length) throw new HttpError(400, 'Un supplément n’existe plus.');
    }

    if ((!partial || has('name')) && !data.name) throw new HttpError(400, 'Donnez un nom à ce produit.');
    if ((!partial || has('description')) && !data.description) throw new HttpError(400, 'Ajoutez une courte description.');
    return data;
}
