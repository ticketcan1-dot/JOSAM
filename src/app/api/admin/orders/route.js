import { handler, ok, requireManager, HttpError } from '@/lib/api';
import { from, many } from '@/lib/db';

// All the orders of one day of work (the calendar).
export const GET = handler(async (request) => {
    const { cafe } = await requireManager();
    const day = new URL(request.url).searchParams.get('day') || '';
    if (!/^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`))) throw new HttpError(400, 'Jour invalide.');
    return ok({ day, currency: cafe.currency, orders: await many(from('orders').select().eq('day', day).order('created_at', { ascending: false })) });
});
