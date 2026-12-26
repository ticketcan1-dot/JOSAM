import { listRoutes, text } from '@/lib/crud';

export const { GET, POST } = listRoutes('staff', { fields: { name: (v) => text(v).slice(0, 40) }, order: (a, b) => a.name.localeCompare(b.name, 'fr') });
