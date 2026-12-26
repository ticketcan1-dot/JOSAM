import { revalidateTag } from 'next/cache';
import { handler, ok, requireManager, sanitize, assertId, HttpError } from '@/lib/api';
import { from, insert, many, remove, update } from '@/lib/db';
import { MENU_TAG } from '@/lib/menu';

export const refreshMenu = () => revalidateTag(MENU_TAG, { expire: 0 });

function clean(body, fields) {
    const data = sanitize(body, Object.keys(fields));
    for (const key of Object.keys(data)) data[key] = fields[key](data[key]);
    if ('name' in data && !data.name) throw new HttpError(400, 'Donnez un nom.');
    return data;
}

/** The kinds of fields of the small lists. */
export const text = (v) => String(v ?? '').trim();
export const flag = (v) => Boolean(v);
export const amount = (v) => Math.max(0, Math.round((Number(v) || 0) * 100) / 100);
export const place = (v) => Math.max(0, Math.round(Number(v) || 0));

/** List / create / update / delete. */
export function listRoutes(table, { fields, order }) {
    return {
        GET: handler(async () => {
            await requireManager();
            return ok((await many(from(table).select())).sort(order));
        }),
        POST: handler(async (request) => {
            await requireManager();
            const made = await insert(table, clean({ name: '', ...await request.json() }, fields));
            refreshMenu();
            return ok(made, 201);
        }),
    };
}

export function itemRoutes(table, { fields = {} } = {}) {
    return {
        PATCH: handler(async (request, { params }) => {
            await requireManager();
            const saved = await update(table, assertId((await params).id), clean(await request.json(), fields));
            if (!saved) throw new HttpError(404, 'Élément introuvable.');
            refreshMenu();
            return ok(saved);
        }),
        DELETE: handler(async (request, { params }) => {
            await requireManager();
            const { id } = await params;
            if (!await remove(table, assertId(id))) throw new HttpError(404, 'Élément introuvable.');
            refreshMenu();
            return ok({ deleted: id });
        }),
    };
}
