import { canSignIn, from, run, tableNumbers } from '@/lib/db';
import { auth } from '@/auth';
import { HttpError, requireStaff } from '@/lib/api';
import { readCode } from '@/lib/code-text';
import Door, { Guest } from '@/components/staff/Door';
import Waiter from '@/components/staff/Waiter';

/** The names shown on the sign-in screen. */
async function team() {
    const members = await run(from('staff').select('id, name').eq('is_active', true)).catch(() => []);
    return members.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

export default async function StaffPage({ searchParams }) {
    if (!canSignIn()) return null; // the layout leads to the page that explains it
    const { c, gerant, equipe } = await searchParams;
    const code = readCode(c);
    let staff;
    try {
        staff = await requireStaff();
    } catch (error) {
        if (!(error instanceof HttpError)) throw error;
        const known = Boolean(await auth());
        if (code && !equipe && !known) return <Guest ticket={code} />;
        return <Door team={await team()} ticket={code} removed={known ? error.message : null} />;
    }
    // This space belongs to the waiters: a manager is asked before going on under their own name
    const manager = !staff.waiter;
    if (manager && !gerant && !code) return <Door team={await team()} manager />;

    return (
        <Waiter
            name={staff.user.name}
            manager={manager}
            code={code}
            tables={await tableNumbers()}
        />
    );
}
