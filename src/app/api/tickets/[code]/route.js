import { getCafe, handler, ok, siteOrigin, HttpError } from '@/lib/api';
import { from, one, toRow } from '@/lib/db';
import { cleanItems } from '@/lib/pricing';
import { openUntil, ownTicket, ticketView } from '@/lib/tickets';

const view = async (ticket, request) => ok({
    ...(await ticketView(ticket, (await getCafe()).currency)),
    link: `${siteOrigin(request.headers)}/serveur?c=${ticket.code}`,
});

// The customer's phone follows its ticket: still open, validated, being prepared…
export const GET = handler(async (request, { params }) => view(await ownTicket((await params).code, request), request));

// The cart changed: the code stays the same. A change that crosses another one starts again from the latest version.
export const PUT = handler(async (request, { params }) => {
    const { code } = await params;
    const items = cleanItems((await request.json()).items);
    for (let attempt = 0; attempt < 5; attempt++) {
        const ticket = await ownTicket(code, request);
        if (ticket.status !== 'open') break;
        const updated = await one(from('tickets')
            .update(toRow({ items, version: ticket.version + 1, expiresAt: openUntil(), updatedAt: new Date().toISOString() }))
            .eq('id', ticket._id).eq('status', 'open').eq('version', ticket.version).select());
        if (updated) return view(updated, request);
    }
    throw new HttpError(409, 'Cette commande vient d’être validée par votre serveur.', 'ordered');
});
