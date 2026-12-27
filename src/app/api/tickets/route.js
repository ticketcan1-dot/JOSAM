import { after } from 'next/server';
import { getCafe, handler, ok, siteOrigin, HttpError } from '@/lib/api';
import { from, tableNumbers } from '@/lib/db';
import { cleanItems, priceItems } from '@/lib/pricing';
import { clearExpired, createTicket, ticketView } from '@/lib/tickets';
import { keyedHash } from '@/lib/codes';

// A whole restaurant can share one connection: this only stops automated abuse.
const MAX_PER_HOUR = 400;

// The cart receives its code.
export const POST = handler(async (request) => {
    const body = await request.json();
    const items = cleanItems(body.items);
    const table = body.tableNumber ? String(body.tableNumber).slice(0, 20) : null;
    const address = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
    const origin = keyedHash(`ip:${address}`);

    // Everything is asked for at the same time: the customer waits for one answer from the database, not for five
    const [cafe, priced, { count }, tables] = await Promise.all([
        getCafe(),
        priceItems(items),
        from('tickets').select('id', { count: 'exact', head: true }).eq('origin', origin).gt('created_at', new Date(Date.now() - 3600e3).toISOString()),
        table ? tableNumbers() : [],
    ]);
    if (!cafe.acceptsOrders) throw new HttpError(403, 'Les commandes sont fermées pour le moment.', 'closed');
    if (priced.lines.every((l) => l.unavailable)) throw new HttpError(409, 'Aucun produit de ce panier n’est disponible.');
    if (count >= MAX_PER_HOUR) throw new HttpError(429, 'Trop de paniers créés depuis cette connexion. Réessayez dans quelques minutes.');

    const ticket = await createTicket({ items, tableNumber: tables.includes(table) ? table : null, origin });
    after(clearExpired);
    return ok({ ...(await ticketView(ticket, cafe.currency, priced)), secret: ticket.secret, link: `${siteOrigin(request.headers)}/serveur?c=${ticket.code}` }, 201);
});
