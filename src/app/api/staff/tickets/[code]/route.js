import { handler, ok, requireStaff, HttpError } from '@/lib/api';
import { priceItems } from '@/lib/pricing';
import { findTicket, trackedUntil } from '@/lib/tickets';
import { dayKey } from '@/lib/cafe-day';
import { call, tableNumbers } from '@/lib/db';
import { CAFE_TIME_ZONE } from '@/lib/site';

async function find(params) {
    const ticket = await findTicket((await params).code);
    if (!ticket) throw new HttpError(404, 'Code inconnu ou expiré. Demandez au client de rouvrir son panier.');
    if (ticket.status !== 'ordered') return ticket;
    const at = new Date(ticket.updatedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: CAFE_TIME_ZONE });
    throw new HttpError(409, `Commande déjà validée${ticket.validatedBy ? ` par ${ticket.validatedBy}` : ''} à ${at}.`, 'ordered');
}

// The waiter scans the code: here is the cart.
export const GET = handler(async (request, { params }) => {
    const { cafe } = await requireStaff();
    const ticket = await find(params);
    return ok({ code: ticket.code, version: ticket.version, tableNumber: ticket.tableNumber, ...(await priceItems(ticket.items)), currency: cafe.currency });
});

// The waiter validates: the cart becomes an order.
export const POST = handler(async (request, { params }) => {
    const { user, cafe, waiter } = await requireStaff();
    const body = await request.json();
    const ticket = await find(params);
    if (ticket.version !== body.version) throw new HttpError(409, 'Le client vient de modifier son panier. Vérifiez-le avant de valider.', 'changed');

    let tableNumber = null;
    if (!body.takeaway) {
        tableNumber = String(body.tableNumber || '').trim();
        if (!tableNumber) throw new HttpError(400, 'Choisissez une table, ou « À emporter ».');
        if (!(await tableNumbers()).includes(tableNumber)) throw new HttpError(400, 'Cette table n’existe pas.');
    }

    const { lines, total } = await priceItems(ticket.items);
    const available = lines.filter((l) => !l.unavailable);
    if (!available.length) throw new HttpError(400, 'Aucun produit de ce panier n’est disponible.');

    // The ticket is reserved and the order written in one step: two waiters can never create the same order twice
    const [order] = await call('place_order', {
        p_ticket: ticket._id,
        p_version: ticket.version,
        p_follow_until: trackedUntil(),
        p_order: {
            items: available.map(({ dish, name, quantity, size, supplements, price }) => ({ dish, name, quantity, size, supplements: supplements.map((s) => ({ name: s.name, price: s.price })), price })),
            total_amount: total,
            table_number: tableNumber,
            customer_name: String(body.customerName || '').trim().slice(0, 80),
            note: String(body.note || '').trim().slice(0, 200),
            served_by: user.name,
            staff_id: waiter?._id ?? null,
            day: dayKey(new Date()),
        },
    });
    if (!order) throw new HttpError(409, 'Le panier vient de changer. Scannez le code à nouveau.', 'changed');
    return ok({ _id: order.id, code: ticket.code, tableNumber, total, currency: cafe.currency }, 201);
});
