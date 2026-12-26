import { from, isId, many } from '@/lib/db';
import { HttpError } from '@/lib/api';

const cents = (v) => Math.round(v * 100) / 100;

/** Keeps only references from what the browser sent: never a name or a price. */
export function cleanItems(raw) {
    if (!Array.isArray(raw) || !raw.length) throw new HttpError(400, 'Votre panier est vide.');
    return raw.slice(0, 50).map((i) => {
        if (!isId(i?.dish)) throw new HttpError(400, 'Produit invalide.');
        return {
            dish: String(i.dish),
            quantity: Math.max(1, Math.min(50, parseInt(i.quantity, 10) || 1)),
            size: i.size ? String(i.size).slice(0, 60) : null,
            supplements: (Array.isArray(i.supplements) ? i.supplements : []).filter(isId).map(String).slice(0, 30),
        };
    });
}

/**
 * Prices a cart from the menu: (price + size + supplements) × quantity.
 * A product that is hidden, or that has no price yet, is not available.
 */
export async function priceItems(items) {
    const [dishes, supplements, hidden] = await Promise.all([
        many(from('dishes').select().in('id', [...new Set(items.map((i) => i.dish))]).eq('is_active', true)),
        many(from('supplements').select().eq('is_active', true)),
        many(from('collections').select('id').eq('is_active', false)),
    ]);
    const lines = items.map((item) => {
        const dish = dishes.find((d) => d._id === item.dish);
        const key = [item.dish, item.size || '', [...item.supplements].sort().join('+')].join('|');
        if (!dish || dish.price === null || hidden.some((c) => c._id === dish.collection)) return { key, dish: item.dish, quantity: item.quantity, unavailable: true, name: dish?.name || '', price: 0 };
        const size = item.size ? dish.sizes.find((s) => s.name === item.size) : null;
        const extras = supplements.filter((s) => item.supplements.includes(s._id) && dish.supplements.includes(s._id));
        const unit = cents(dish.price + (size?.price || 0) + extras.reduce((t, s) => t + s.price, 0));
        return {
            key, dish: dish._id, name: dish.name, image: dish.image, quantity: item.quantity,
            size: size ? { name: size.name, price: size.price || 0 } : null,
            supplements: extras.map((s) => ({ _id: s._id, name: s.name, price: s.price })),
            unit, price: cents(unit * item.quantity),
        };
    });
    return { lines, total: cents(lines.reduce((t, l) => t + l.price, 0)) };
}
