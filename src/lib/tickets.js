import { from, insert, one, run } from '@/lib/db';
import { HttpError } from '@/lib/api';
import { priceItems } from '@/lib/pricing';
import { randomCode, randomSecret, readCode, sameSecret } from '@/lib/codes';

const HOUR = 60 * 60 * 1000;
const inHours = (hours) => new Date(Date.now() + hours * HOUR).toISOString();
export const openUntil = () => inHours(6);
export const trackedUntil = () => inHours(24);

/** Carts that have expired leave their codes. Done once the customer has been answered. */
export const clearExpired = () => run(from('tickets').delete().lt('expires_at', new Date().toISOString()).select('id')).catch(console.error);

/** Creates the cart's ticket with a short code not used by any other cart. */
export async function createTicket(data) {
    for (let attempt = 0; ; attempt++) {
        try {
            return await insert('tickets', { ...data, code: randomCode(attempt < 6 ? 4 : 5), secret: randomSecret(), expiresAt: openUntil() });
        } catch (error) {
            if (!error.duplicate || attempt > 9) throw error;
        }
    }
}

export const findTicket = (code) => one(from('tickets').select().eq('code', readCode(code)).gt('expires_at', new Date().toISOString()));

/** The customer's own ticket: the phone must know its secret. */
export async function ownTicket(code, request) {
    const ticket = await findTicket(code);
    if (!ticket || !sameSecret(ticket.secret, request.headers.get('x-ticket-secret'))) throw new HttpError(404, 'Ce panier a expiré.', 'expired');
    return ticket;
}

/** What the customer's phone needs to show its ticket. `priced`: its lines, when they have just been priced. */
export async function ticketView(ticket, currency, priced) {
    const base = { code: ticket.code, version: ticket.version, status: ticket.status, tableNumber: ticket.tableNumber };
    if (ticket.status === 'ordered') {
        const order = await one(from('orders').select().eq('id', ticket.order));
        return {
            ...base,
            order: order && {
                status: order.status, tableNumber: order.tableNumber, total: order.totalAmount, createdAt: order.createdAt, servedBy: order.servedBy,
                lines: order.items.map((i) => ({ name: i.name, quantity: i.quantity, size: i.size?.name || '', supplements: (i.supplements || []).map((s) => s.name), price: i.price })),
            },
            currency,
        };
    }
    return { ...base, ...(priced || await priceItems(ticket.items)), currency };
}
