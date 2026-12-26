import { tableNumbers } from '@/lib/db';
import Orders from '@/components/admin/Orders';

export default async function OrdersPage() {
    return <Orders tables={await tableNumbers().catch(() => [])} />;
}
