import bcrypt from 'bcryptjs';
import { handler, ok, requireOwner, HttpError } from '@/lib/api';
import { from, insert, many } from '@/lib/db';
import { text } from '@/lib/crud';

const view = ({ _id, name, email, createdAt }) => ({ _id, name, email, createdAt });

export function goodPassword(value) {
    const password = String(value || '');
    if (password.length < 8 || password.length > 72) throw new HttpError(400, 'Le mot de passe doit avoir au moins 8 caractères.');
    return bcrypt.hash(password, 12);
}

// The managers' accounts: only the owner sees them and changes them.
export const GET = handler(async () => {
    await requireOwner();
    return ok((await many(from('managers').select())).map(view).sort((a, b) => a.name.localeCompare(b.name, 'fr')));
});

export const POST = handler(async (request) => {
    await requireOwner();
    const body = await request.json();
    const name = text(body.name).slice(0, 80), email = text(body.email).toLowerCase();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Indiquez le nom et l’e-mail du gérant.');
    const taken = new HttpError(409, 'Cet e-mail est déjà utilisé.');
    if (email === (process.env.ADMIN_EMAIL || '').trim().toLowerCase()) throw taken;
    try {
        return ok(view(await insert('managers', { name, email, passwordHash: await goodPassword(body.password) })), 201);
    } catch (error) {
        throw error.duplicate ? taken : error;
    }
});
