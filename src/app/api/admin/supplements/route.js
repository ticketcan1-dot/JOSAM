import { amount, flag, listRoutes, text } from '@/lib/crud';

export const { GET, POST } = listRoutes('supplements', { fields: { name: text, price: amount, isActive: flag }, order: (a, b) => a.name.localeCompare(b.name, 'fr') });
