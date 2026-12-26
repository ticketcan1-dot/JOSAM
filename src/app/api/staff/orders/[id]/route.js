import { handler, ok, ordersOf, requireStaff, assertId, HttpError } from '@/lib/api';
import { from, one } from '@/lib/db';
import { ORDER_STATUS } from '@/lib/site';

export const PATCH = handler(async (request, { params }) => {
    const staff = await requireStaff();
    const id = assertId((await params).id);
    const { status } = await request.json();
    if (!Object.hasOwn(ORDER_STATUS, status)) throw new HttpError(400, 'Statut inconnu.');
    const order = await one(ordersOf(staff, from('orders').update({ status, updated_at: new Date().toISOString() }).eq('id', id)).select());
    if (!order) throw new HttpError(404, 'Commande introuvable.');
    return ok(order);
});
