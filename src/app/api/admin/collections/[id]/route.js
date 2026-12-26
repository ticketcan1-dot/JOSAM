import { flag, itemRoutes, place, text } from '@/lib/crud';

// The products of a deleted collection stay on the menu, without a collection
export const { PATCH, DELETE } = itemRoutes('collections', { fields: { name: text, description: text, image: text, isActive: flag, position: place } });
