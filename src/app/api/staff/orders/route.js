import { handler, ok, ordersOf, requireStaff } from '@/lib/api';
import { from, many } from '@/lib/db';

// Orders of the last 18 hours (a whole service, even after midnight): a waiter only gets their own.
export const GET = handler(async () => {
    const staff = await requireStaff();
    const since = new Date(Date.now() - 18 * 3600e3).toISOString();
    const orders = await many(ordersOf(staff, from('orders').select().gt('created_at', since)).order('created_at', { ascending: false }).limit(300));
    return ok({ orders, currency: staff.cafe.currency });
});
