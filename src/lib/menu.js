import { unstable_cache } from 'next/cache';
import { connected, from, many } from '@/lib/db';
import { byPosition } from '@/lib/by-position';
import { exampleMenu, NO_PHOTO } from '@/lib/example';
import { getCafe, HttpError } from '@/lib/api';
import { SCENES } from '@/content/film';

export const MENU_TAG = 'menu';

/** The menu as the customers see it. */
async function readMenu() {
    const [cafe, allCollections, allDishes, supplements] = await Promise.all([
        getCafe(), many(from('collections').select()), many(from('dishes').select().eq('is_active', true)), many(from('supplements').select().eq('is_active', true)),
    ]);
    const extras = new Map(supplements.map((s) => [s._id, { _id: s._id, name: s.name, price: s.price }]));
    const collections = allCollections.filter((c) => c.isActive).sort(byPosition);
    const shown = new Set(collections.map((c) => c._id));
    // A product whose collection is hidden is hidden too
    const dishes = allDishes.filter((d) => !d.collection || shown.has(d.collection)).sort(byPosition).map((d) => ({
        _id: d._id, name: d.name, description: d.description, price: d.price, image: d.image || NO_PHOTO, images: d.images, collection: d.collection,
        sizes: d.sizes, supplements: d.supplements.map((s) => extras.get(s)).filter(Boolean),
        prepTime: d.prepTime, ingredients: d.ingredients, allergens: d.allergens, tags: d.tags, calories: d.calories,
    }));
    const known = new Set(dishes.map((d) => d._id));
    const { name, description, address, city, phone, currency, openingHours, instagram, acceptsOrders, photos } = cafe;
    return {
        available: true,
        cafe: { name, description, address, city, phone, currency, openingHours, instagram, acceptsOrders, photos },
        collections: collections.map((c) => ({ _id: c._id, name: c.name, description: c.description, image: c.image })),
        dishes,
        featured: cafe.featured.filter((id) => known.has(id)),
        // The product of each scene of the film: the one chosen in the admin, or the one with the name written in content/film.js
        film: Object.fromEntries(SCENES.map((s) => {
            const chosen = cafe.filmDishes[s.key];
            return [s.key, known.has(chosen) ? chosen : dishes.find((d) => d.name.toLowerCase() === s.dish.toLowerCase())?._id || null];
        })),
    };
}

/** Kept for a minute, and read again as soon as the admin saves something. */
const cachedMenu = unstable_cache(readMenu, ['menu'], { tags: [MENU_TAG], revalidate: 60 });

export async function getMenu() {
    if (!connected()) return exampleMenu();
    try {
        return await cachedMenu();
    } catch (error) {
        // The tables are not installed yet: the starting menu, as without a database
        if (error?.notInstalled || (error instanceof HttpError && error.code === 'install')) return exampleMenu();
        throw error;
    }
}
