/** Hosting servers run on universal time: the hours written by the server use the restaurant's. */
export const CAFE_TIME_ZONE = process.env.CAFE_TIME_ZONE || 'Africa/Casablanca';

/** Public address of the site (APP_URL), typed with or without "https://". Null when it is not set. */
export const SITE_ORIGIN = (() => {
    const typed = (process.env.APP_URL || '').trim();
    if (!typed) return null;
    try {
        return new URL(/^https?:\/\//i.test(typed) ? typed : `https://${typed}`).origin;
    } catch {
        return null;
    }
})();

/** The steps of an order, in the words of the restaurant. */
export const ORDER_STATUS = {
    pending: { label: 'Reçue', next: 'preparing', action: 'Lancer la préparation' },
    preparing: { label: 'En préparation', next: 'ready', action: 'Commande prête' },
    ready: { label: 'Prête', next: 'delivered', action: 'Commande servie' },
    delivered: { label: 'Servie' },
    cancelled: { label: 'Annulée' },
};
