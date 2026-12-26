import { handler, ok, requireManager, assertId, siteOrigin, HttpError } from '@/lib/api';
import { staffBadge, staffLink, staffPin } from '@/lib/badges';
import { from, one, update } from '@/lib/db';
import { itemRoutes } from '@/lib/crud';

async function member(params) {
    await requireManager();
    const found = await one(from('staff').select().eq('id', assertId((await params).id)));
    if (!found) throw new HttpError(404, 'Personne introuvable.');
    return found;
}

const card = (m, request) => ({ _id: m._id, name: m.name, pin: staffPin(m), link: staffLink(siteOrigin(request.headers), staffBadge(m)) });

// The waiter's code and QR code, as often as needed.
export const GET = handler(async (request, { params }) => {
    const m = await member(params);
    if (!m.isActive) throw new HttpError(409, 'Cette personne n’a plus accès.');
    return ok(card(m, request));
});

// New code: the old one stops working and every connected phone is signed out.
export const POST = handler(async (request, { params }) => {
    const m = await member(params);
    return ok(card(await update('staff', m._id, { isActive: true, tries: 0, lockedUntil: null, lastSeenAt: null, accessVersion: m.accessVersion + 1, sessionVersion: m.sessionVersion + 1 }), request));
});

// Remove access: every connected phone is signed out.
export const PATCH = handler(async (request, { params }) => {
    const m = await member(params);
    return ok(await update('staff', m._id, { isActive: false, sessionVersion: m.sessionVersion + 1 }));
});

export const { DELETE } = itemRoutes('staff');
