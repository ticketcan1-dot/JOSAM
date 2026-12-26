import bcrypt from 'bcryptjs';
import { call, from, isId, many, one, run, toRow } from '@/lib/db';
import { sameSecret } from '@/lib/codes';
import { readBadge } from '@/lib/code-text';
import { managerBadge, staffBadge, staffPin } from '@/lib/badges';

const staffUser = (member) => ({ id: member._id, name: member.name, role: 'staff', sessionVersion: member.sessionVersion });
const managerUser = (account) => ({ id: account._id, name: account.name, email: account.email, role: 'manager', sessionVersion: account.sessionVersion });
const arrived = (member) => run(from('staff').update(toRow({ lastSeenAt: new Date().toISOString(), tries: 0, lockedUntil: null })).eq('id', member._id).select('id'));

// Compared when no account has this e-mail, so that the answer takes the same time
const NOBODY = '$2b$12$C6UzMDM.H6dfI/f/IKcEeOe2QH9N3s8F8VJ0c9yq8pJd1m9v8uQ1K';

/** The owner (e-mail and password of the site's settings) or a manager's account. Null when they do not match. */
export async function withPassword(typedEmail, typedPassword) {
    const email = String(typedEmail || '').trim().toLowerCase(), password = String(typedPassword || '');
    if (!email || !password) return null;
    const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
    if (ADMIN_EMAIL && ADMIN_PASSWORD && email === ADMIN_EMAIL.trim().toLowerCase() && sameSecret(password, ADMIN_PASSWORD)) {
        return { id: 'owner', name: 'Administrateur', email, role: 'owner' };
    }
    const account = await one(from('managers').select().eq('email', email));
    const right = await bcrypt.compare(password, account?.passwordHash || NOBODY);
    return account && right ? managerUser(account) : null;
}

/** A waiter chose their name and typed their six digits. Returns the user, or the name of the problem. */
export async function withPin(id, typed) {
    const pin = String(typed || '').replace(/\D/g, '');
    if (!isId(id) || pin.length !== 6) return 'access';
    // The try is counted before the code is compared, in one step (see installation.sql): many tries at once cannot slip through
    const [counted] = await call('try_pin', { p_id: id });
    if (!counted) return await one(from('staff').select('id').eq('id', id).eq('is_active', true)) ? 'locked' : 'access';
    const member = { _id: counted.id, name: counted.name, accessVersion: counted.access_version, sessionVersion: counted.session_version };
    if (!sameSecret(pin, staffPin(member))) return counted.locked_until ? 'locked' : 'access';
    await arrived(member);
    return staffUser(member);
}

/** The code of a card (QR code or barcode). A manager's card opens both spaces, a waiter's card only theirs. */
export async function withBadge(text, space) {
    const code = readBadge(text);
    if (!code) return 'access';
    const [cafe, managers, team] = await Promise.all([
        one(from('settings').select('badge_version, badge_active').eq('id', 1)),
        many(from('managers').select().eq('badge_active', true)),
        many(from('staff').select().eq('is_active', true)),
    ]);
    if (cafe?.badgeActive && sameSecret(code, managerBadge('owner', cafe.badgeVersion))) return { id: 'owner', name: 'Administrateur', role: 'owner', badge: cafe.badgeVersion };
    const account = managers.find((m) => sameSecret(code, managerBadge(m._id, m.badgeVersion)));
    if (account) return { ...managerUser(account), badge: account.badgeVersion };
    const member = team.find((m) => sameSecret(code, staffBadge(m)));
    if (!member) return 'access';
    if (space === 'manager') return 'staff';
    await arrived(member);
    return staffUser(member);
}
