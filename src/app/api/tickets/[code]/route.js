import { getCafe, handler, ok, siteOrigin, HttpError } from '@/lib/api';
import { from, one, tableNumbers, toRow } from '@/lib/db';
import { cleanItems, priceItems } from '@/lib/pricing';
import { openUntil, ownTicket, ticketView } from '@/lib/tickets';

const view = async (ticket, request, cafe, priced) => ok({
    ...(await ticketView(ticket, cafe.currency, priced)),
    link: `${siteOrigin(request.headers)}/serveur?c=${ticket.code}`,
});

// The customer's phone follows its ticket: still open, validated, being prepared…
export const GET = handler(async (request, { params }) => {
    const { code } = await params;
    const [ticket, cafe] = await Promise.all([ownTicket(code, request), getCafe()]);
    return view(ticket, request, cafe);
});

// The cart changed: the code stays the same. A change that crosses another one starts again from the latest version.
export const PUT = handler(async (request, { params }) => {
    const { code } = await params;
    const body = await request.json();
    const items = cleanItems(body.items);
    const table = body.tableNumber ? String(body.tableNumber).slice(0, 20) : null;
    let [ticket, cafe, priced, tables] = await Promise.all([ownTicket(code, request), getCafe(), priceItems(items), table ? tableNumbers() : []]);
    for (let attempt = 0; attempt < 5; attempt++) {
        if (attempt) ticket = await ownTicket(code, request);
        if (ticket.status !== 'open') break;
        const updated = await one(from('tickets')
            .update(toRow({ items, ...(tables.includes(table) && { tableNumber: table }), version: ticket.version + 1, expiresAt: openUntil(), updatedAt: new Date().toISOString() }))
            .eq('id', ticket._id).eq('status', 'open').eq('version', ticket.version).select());
        if (updated) return view(updated, request, cafe, priced);
    }
    throw new HttpError(409, 'Cette commande vient d’être validée par votre serveur.', 'ordered');
});
