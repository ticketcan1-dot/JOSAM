import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { connected, DbError, from, isId, one } from '@/lib/db';
import { SITE_ORIGIN } from '@/lib/site';

export class HttpError extends Error {
    constructor(status, message, code) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

export const ok = (data, status = 200) => NextResponse.json({ success: true, data }, { status });

export const NOT_INSTALLED = 'La base n’est pas encore prête : le fichier supabase/installation.sql n’a pas été lancé, ou la clé secrète n’est pas la bonne.';

function explain(error) {
    if (error instanceof HttpError) return error;
    if (error instanceof SyntaxError) return new HttpError(400, 'Demande illisible.');
    if (error instanceof DbError) {
        if (error.duplicate) return new HttpError(409, 'Ce nom existe déjà.');
        if (error.refused) return new HttpError(400, 'Une information n’est pas valable. Vérifiez le formulaire.');
        if (error.notInstalled) return new HttpError(503, NOT_INSTALLED, 'install');
    }
    console.error(error);
    return new HttpError(500, 'Le serveur a rencontré un problème. Réessayez.');
}

/** The time spent on the server, visible in the browser's tools: to see at once what is slow. */
function timed(response, start) {
    response.headers.set('Server-Timing', `app;dur=${Math.round(performance.now() - start)}`);
    return response;
}

/** Wraps a route handler: turns thrown errors into JSON responses. */
export function handler(fn) {
    return async (request, ctx) => {
        const start = performance.now();
        try {
            if (!connected()) throw new HttpError(503, 'Carte d’exemple : les codes arrivent dès que la base de données est reliée.', 'example');
            return timed(await fn(request, ctx), start);
        } catch (error) {
            const { status, message, code } = explain(error);
            return timed(NextResponse.json({ success: false, error: message, code }, { status }), start);
        }
    };
}

/** The restaurant's own line: name, address, opening of the orders… */
export async function getCafe() {
    const cafe = await one(from('settings').select().eq('id', 1));
    if (!cafe) throw new HttpError(503, NOT_INSTALLED, 'install');
    return cafe;
}

/**
 * The person in charge: the owner, whose e-mail and password are in the site's settings (ADMIN_EMAIL, ADMIN_PASSWORD),
 * or a manager whose account the owner created.
 */
export async function requireManager() {
    const user = (await auth())?.user;
    if (user?.role !== 'owner' && user?.role !== 'manager') throw new HttpError(401, 'Connectez-vous pour continuer.');
    const [cafe, account] = await Promise.all([getCafe(), user.role === 'manager' ? one(from('managers').select().eq('id', user.id)) : null]);
    if (user.role === 'manager' && account?.sessionVersion !== user.sessionVersion) throw new HttpError(401, 'Votre accès a changé. Connectez-vous à nouveau.');
    // Signed in with a card that has been changed or switched off since
    const badge = account || cafe;
    if (user.badge && !(badge.badgeActive && badge.badgeVersion === user.badge)) throw new HttpError(401, 'Ce code de connexion a été changé. Connectez-vous à nouveau.');
    return { user: { id: user.id, name: account?.name || 'Administrateur' }, cafe, owner: !account, account };
}

export async function requireOwner() {
    const found = await requireManager();
    if (!found.owner) throw new HttpError(403, 'Réservé à l’administrateur.');
    return found;
}

/** A waiter with a connected phone, or the manager. */
export async function requireStaff() {
    const user = (await auth())?.user;
    if (user?.role !== 'staff') return requireManager();
    const [waiter, cafe] = await Promise.all([one(from('staff').select().eq('id', user.id)), getCafe()]);
    if (!waiter?.isActive || waiter.sessionVersion !== user.sessionVersion) throw new HttpError(401, 'Votre accès a changé. Demandez votre code au gérant.');
    return { user: { id: waiter._id, name: waiter.name }, cafe, waiter };
}

/** Limits a request to the orders this person may see and change: a waiter's own ones, all of them for a manager. */
export const ordersOf = ({ waiter }, request) => (waiter ? request.eq('staff_id', waiter._id) : request);

/** Strips the fields a browser must never set directly. */
export const sanitize = (body, allowed) => Object.fromEntries(Object.entries(body || {}).filter(([key]) => allowed.includes(key)));

export function assertId(id) {
    if (!isId(id)) throw new HttpError(400, 'Identifiant invalide.');
    return id;
}

/** Public address of the site, used inside the QR codes. */
export function siteOrigin(headers) {
    if (SITE_ORIGIN) return SITE_ORIGIN;
    const host = headers.get('x-forwarded-host') || headers.get('host');
    const proto = headers.get('x-forwarded-proto') || (/^(localhost|127\.)/.test(host || '') ? 'http' : 'https');
    return `${proto}://${host}`;
}
