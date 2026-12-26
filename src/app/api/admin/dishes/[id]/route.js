import { handler, ok, requireManager, assertId, HttpError } from '@/lib/api';
import { itemRoutes, refreshMenu } from '@/lib/crud';
import { update } from '@/lib/db';
import { normalizeDish } from '@/lib/dishes';

export const PATCH = handler(async (request, { params }) => {
    await requireManager();
    const id = assertId((await params).id);
    const dish = await update('dishes', id, await normalizeDish(await request.json(), { partial: true }));
    if (!dish) throw new HttpError(404, 'Produit introuvable.');
    refreshMenu();
    return ok(dish);
});

export const { DELETE } = itemRoutes('dishes');
