import { handler, ok, requireOwner, assertId, HttpError } from '@/lib/api';
import { from, one, remove, update } from '@/lib/db';
import { goodPassword } from '../route';

// New password: the manager's devices are signed out.
export const PATCH = handler(async (request, { params }) => {
    await requireOwner();
    const account = await one(from('managers').select().eq('id', assertId((await params).id)));
    if (!account) throw new HttpError(404, 'Compte introuvable.');
    await update('managers', account._id, { passwordHash: await goodPassword((await request.json()).password), sessionVersion: account.sessionVersion + 1 });
    return ok({ _id: account._id });
});

export const DELETE = handler(async (request, { params }) => {
    await requireOwner();
    const { id } = await params;
    if (!await remove('managers', assertId(id))) throw new HttpError(404, 'Compte introuvable.');
    return ok({ deleted: id });
});
