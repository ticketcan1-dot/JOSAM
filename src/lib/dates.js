// The days are the restaurant's: read as plain dates, whatever the clock of this computer says
export const date = (key, options) => new Date(`${key.length === 7 ? `${key}-01` : key}T12:00:00Z`).toLocaleDateString('fr-FR', { ...options, timeZone: 'UTC' });
export const monthName = (key) => date(key, { month: 'long', year: 'numeric' });
export const dayText = (key) => date(key, { weekday: 'long', day: 'numeric', month: 'long' });

/** "2026-01", -1 -> "2025-12" */
export function shiftMonth(key, by) {
    const [year, month] = key.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1 + by, 1)).toISOString().slice(0, 7);
}
