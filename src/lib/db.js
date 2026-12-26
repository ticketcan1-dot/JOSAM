import { createClient } from '@supabase/supabase-js';

/*
 * The café's data, in Supabase. Only this server reads and writes it, with the project's secret key: the browser never
 * talks to the database. Every table starts with "josam_", because the project is shared with another site.
 */
const address = () => (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const secretKey = () => (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '').trim();
const sessions = () => process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;

/** Without a database the site still opens, with the starting menu (see lib/example.js). */
export const connected = () => Boolean(address() && secretKey());
export const canSignIn = () => connected() && Boolean(sessions());

/** Names of the settings that are still to be filled in. */
export const missingSettings = () => Object.entries({
    NEXT_PUBLIC_SUPABASE_URL: address(),
    SUPABASE_SERVICE_ROLE_KEY: secretKey(),
    AUTH_SECRET: sessions(),
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
}).filter(([, value]) => !value).map(([name]) => name);

let client;
export function supabase() {
    client ||= createClient(address(), secretKey(), {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: { fetch: (url, options) => fetch(url, { ...options, cache: 'no-store', signal: options?.signal || AbortSignal.timeout(15000) }) },
    });
    return client;
}

export class DbError extends Error {
    constructor({ message, code }, status) {
        super(message || 'Supabase');
        this.name = 'DbError';
        this.duplicate = code === '23505';
        this.refused = ['23514', '23502', '22P02', '22003', '22001'].includes(code); // a value the table does not accept
        // The tables are not there yet, or the key is not the right one: the admin explains what to do
        this.notInstalled = ['PGRST205', 'PGRST202', '42P01', '42883', '42501'].includes(code) || status === 401 || status === 403;
    }
}

// In the code: createdAt, _id, collection. In the tables: created_at, id, collection_id.
const FIELDS = { id: '_id', collection_id: 'collection', order_id: 'order', staff_id: 'staff' };
const COLUMNS = Object.fromEntries(Object.entries(FIELDS).map(([column, field]) => [field, column]));
const toField = (column) => FIELDS[column] || column.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
const toColumn = (field) => COLUMNS[field] || field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
const rename = (object, name) => Object.fromEntries(Object.entries(object).map(([key, value]) => [name(key), value]));

export const toRow = (data) => rename(data, toColumn);
const fromRow = (row) => row && rename(row, toField);

export const from = (table) => supabase().from(`josam_${table}`);

/** Runs a request: what it found, or a DbError. */
export async function run(request) {
    const { data, error, status, count } = await request;
    if (error) throw new DbError(error, status);
    return data ?? count;
}
export const many = async (request) => (await run(request)).map(fromRow);
/** One line, or null. */
export const one = async (request) => fromRow(await run(request.maybeSingle()));

export const insert = (table, data) => one(from(table).insert(toRow(data)).select());
/** Changes one line. Null when it does not exist, or does not match `where` any more. */
export function update(table, id, data, where = {}) {
    let request = from(table).update({ ...toRow(data), ...(table !== 'tables' && { updated_at: new Date().toISOString() }) }).eq('id', id);
    for (const [key, value] of Object.entries(where)) request = request.eq(toColumn(key), value);
    return one(request.select());
}
export const remove = (table, id) => one(from(table).delete().eq('id', id).select());
export const call = (name, params) => run(supabase().rpc(`josam_${name}`, params));

export const isId = (value) => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(String(value ?? ''));

/** The numbers and names of the tables, in order. */
export const tableNumbers = async () => (await run(from('tables').select('number'))).map((t) => t.number).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
