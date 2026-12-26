import { redirect } from 'next/navigation';
import { HttpError, requireManager, NOT_INSTALLED } from '@/lib/api';
import { Refused } from '@/components/admin/Gate';
import Shell from '@/components/admin/Shell';

export default async function AdminLayout({ children }) {
    let found;
    try {
        found = await requireManager();
    } catch (error) {
        if (error.status === 401) redirect('/admin/login');
        if (error instanceof HttpError || error.notInstalled) return <Refused message={error.notInstalled ? NOT_INSTALLED : error.message} />;
        throw error;
    }
    return <Shell name={found.user.name} cafe={found.cafe.name} currency={found.cafe.currency}>{children}</Shell>;
}
