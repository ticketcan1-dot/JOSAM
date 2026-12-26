import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { from, many, tableNumbers } from '@/lib/db';
import { HttpError, requireManager, siteOrigin } from '@/lib/api';
import { badgeState, managerBadge, managerLink, staffBadge, staffLink, staffPin } from '@/lib/badges';
import AccessCards from '@/components/admin/AccessCards';
import TableCards from '@/components/admin/TableCards';

export const metadata = { title: 'Cartes à imprimer' };

export default async function PrintPage({ searchParams }) {
    const { carte } = await searchParams; // nothing: the tables | "equipe" | "moi" | a waiter's id
    let found;
    try {
        found = await requireManager();
    } catch (error) {
        if (error instanceof HttpError) redirect('/admin');
        throw error;
    }
    const origin = siteOrigin(await headers());
    if (carte === 'moi') {
        const state = badgeState(found);
        if (!state.active) redirect('/admin/reglages');
        const code = managerBadge(state.id, state.version);
        return <AccessCards back="/admin/reglages" cards={[{ id: 'moi', name: found.user.name, role: 'gérant', link: managerLink(origin, code), barcode: code }]} />;
    }
    if (carte) {
        const members = (await many(from('staff').select().eq('is_active', true).order('name'))).filter((m) => carte === 'equipe' || m._id === carte);
        return <AccessCards back="/admin/salle" cards={members.map((m) => ({ id: m._id, name: m.name, role: 'espace serveur', link: staffLink(origin, staffBadge(m)), pin: staffPin(m) }))} />;
    }
    return <TableCards origin={origin} tables={await tableNumbers()} />;
}
