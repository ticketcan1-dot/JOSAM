import { handler, ok, requireManager } from '@/lib/api';
import { byPosition } from '@/lib/by-position';
import { refreshMenu } from '@/lib/crud';
import { from, insert, many } from '@/lib/db';
import { normalizeDish } from '@/lib/dishes';

export const GET = handler(async () => {
    await requireManager();
    return ok((await many(from('dishes').select())).sort(byPosition));
});

export const POST = handler(async (request) => {
    await requireManager();
    const data = await normalizeDish(await request.json());
    const { count } = await from('dishes').select('id', { count: 'exact', head: true });
    const dish = await insert('dishes', { ...data, position: count || 0 });
    refreshMenu();
    return ok(dish, 201);
});
