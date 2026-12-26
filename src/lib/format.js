const numbers = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const money = (value, currency = 'DH') => `${numbers.format(Math.round((Number(value) || 0) * 100) / 100)} ${currency}`;

/** What a product costs. Without a price it is shown, but it cannot be ordered yet. */
export const hasPrice = (dish) => dish.price !== null && dish.price !== undefined;
export const priceOf = (dish, currency) => (hasPrice(dish) ? `${dish.sizes.some((s) => s.price > 0) ? 'dès ' : ''}${money(dish.price, currency)}` : 'Prix à venir');

/** "7" -> "Table 7"; "Terrasse 1" keeps its name; no table: to take away. */
export const placeName = (table) => (!table ? 'À emporter' : /^\d/.test(table) ? `Table ${table}` : table);

export const time = (date) => new Date(date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

export function since(date, now = Date.now()) {
    const minutes = Math.max(0, Math.round((now - new Date(date).getTime()) / 60000));
    if (minutes < 1) return 'à l’instant';
    if (minutes < 60) return `il y a ${minutes} min`;
    return `à ${time(date)}`;
}

/** "Pizza saumon fumé" -> ["Pizza", "saumon fumé"]: the brand sets names in two voices. */
export function twoVoices(name = '') {
    const clean = String(name).trim().replace(/\s+/g, ' ');
    const cut = clean.indexOf(' ');
    return cut < 0 ? [clean, ''] : [clean.slice(0, cut), clean.slice(cut + 1)];
}
