import START from '@/content/menu.json';
import { SCENES } from '@/content/film';

/** Shown until a product has its own photo. */
export const NO_PHOTO = '/brand/photo-a-venir.webp';

// Shaped like the ids of the database
const exampleId = (kind, index) => `${kind}000000-0000-4000-8000-${String(index).padStart(12, '0')}`;

/** The starting menu (the one that installation.sql writes in the database), shown while no database is connected. */
export function exampleMenu() {
    const groups = new Map(START.collections.map((c, i) => [c.name, exampleId('ec', i)]));
    const dishes = START.dishes.map((d, i) => ({
        _id: exampleId('ed', i), name: d.name, description: d.description, price: d.price, image: d.image || NO_PHOTO, images: [], collection: groups.get(d.collection),
        sizes: [], supplements: [], prepTime: null, ingredients: [], allergens: [], tags: [], calories: null,
    }));
    return {
        available: true,
        cafe: { name: 'JOSAM', description: '', address: '', city: 'Casablanca', phone: '', currency: 'DH', openingHours: '', instagram: 'josamcaferestaurant', acceptsOrders: true, photos: {} },
        collections: START.collections.map((c) => ({ _id: groups.get(c.name), name: c.name, description: c.description, image: c.image })),
        dishes,
        featured: START.dishes.map((d, i) => [d.featured, dishes[i]._id]).filter(([rank]) => rank != null).sort((a, b) => a[0] - b[0]).map(([, id]) => id),
        film: Object.fromEntries(SCENES.map((s) => [s.key, dishes.find((d) => d.name === s.dish)?._id || null])),
    };
}
