import { byPosition } from '@/lib/by-position';
import { flag, listRoutes, place, text } from '@/lib/crud';

export const { GET, POST } = listRoutes('collections', { fields: { name: text, description: text, image: text, isActive: flag, position: place }, order: byPosition });
