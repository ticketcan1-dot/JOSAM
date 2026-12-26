import { getCafe, handler, ok, siteOrigin, HttpError } from '@/lib/api';
import { from, tableNumbers } from '@/lib/db';
import { cleanItems, priceItems } from '@/lib/pricing';
import { createTicket, ticketView } from '@/lib/tickets';
import { keyedHash } from '@/lib/codes';

// A whole restaurant can share one connection: this only stops automated abuse.
const MAX_PER_HOUR = 400;

// The customer opens their cart: it receives its code.
export const POST = handler(async (request) => {
    const cafe = await getCafe();
    if (!cafe.acceptsOrders) throw new HttpError(403, 'Les commandes sont fermées pour le moment.', 'closed');
    const body = await request.json();
    const items = cleanItems(body.items);
    if ((await priceItems(items)).lines.every((l) => l.unavailable)) throw new HttpError(409, 'Aucun produit de ce panier n’est disponible.');

    const address = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
    const origin = keyedHash(`ip:${address}`);
    const { count } = await from('tickets').select('id', { count: 'exact', head: true }).eq('origin', origin).gt('created_at', new Date(Date.now() - 3600e3).toISOString());
    if (count >= MAX_PER_HOUR) throw new HttpError(429, 'Trop de paniers créés depuis cette connexion. Réessayez dans quelques minutes.');

    const table = body.tableNumber ? String(body.tableNumber).slice(0, 20) : null;
    const tableNumber = table && (await tableNumbers()).includes(table) ? table : null;
    const ticket = await createTicket({ items, tableNumber, origin });
    return ok({ ...(await ticketView(ticket, cafe.currency)), secret: ticket.secret, link: `${siteOrigin(request.headers)}/serveur?c=${ticket.code}` }, 201);
});
