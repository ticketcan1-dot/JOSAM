import { amount, flag, itemRoutes, text } from '@/lib/crud';

// A deleted supplement also leaves the products that offered it (see installation.sql)
export const { PATCH, DELETE } = itemRoutes('supplements', { fields: { name: text, price: amount, isActive: flag } });
