import { handler, ok, requireManager } from '@/lib/api';
import { dayKey, daysOf, monthKeys } from '@/lib/cafe-day';
import { shiftMonth } from '@/lib/dates';
import { call } from '@/lib/db';

const DAY = 24 * 3600e3;
const sum = (rows) => rows.reduce((t, r) => ({ total: t.total + r.total, count: t.count + r.count }), { total: 0, count: 0 });
const kept = (rows) => rows.filter((r) => r.status !== 'cancelled');

/** What a period brought in: cancelled orders are counted apart and never add to the amounts. */
function summary(rows) {
    const { total, count } = sum(kept(rows));
    const waiters = {}, status = {};
    for (const r of rows) {
        status[r.status] = (status[r.status] || 0) + r.count;
        if (r.status === 'cancelled') continue;
        const w = waiters[r.waiter || ''] ||= { name: r.waiter || 'Sans serveur', total: 0, count: 0 };
        w.total += r.total;
        w.count += r.count;
    }
    return { total, count, average: count ? total / count : 0, status, waiters: Object.values(waiters).sort((a, b) => b.total - a.total) };
}

export const GET = handler(async (request) => {
    const { cafe } = await requireManager();
    const today = dayKey(new Date()), yesterday = dayKey(new Date(Date.now() - DAY)), current = today.slice(0, 7);
    const asked = new URL(request.url).searchParams.get('month') || '';
    const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) && asked < current ? asked : current;
    const before = shiftMonth(month, -1);
    // The orders already hold their day of work: the database only has to add them up (see installation.sql)
    const { rows, months: byMonth, first, bestToday, bestMonth } = await call('dashboard', { p_today: today, p_month: `${month}-01` });

    const inMonth = (key) => rows.filter((r) => r.day.startsWith(key));
    const thisMonth = inMonth(month);
    // The month in progress is compared with the same number of days of the month before
    const until = month === current ? today.slice(8) : '31';
    return ok({
        currency: cafe.currency,
        today: { day: today, ...summary(rows.filter((r) => r.day === today)), best: bestToday },
        yesterday: sum(kept(rows.filter((r) => r.day === yesterday))),
        month: {
            key: month, current: month === current, ...summary(thisMonth), best: bestMonth,
            before: { key: before, ...sum(kept(inMonth(before)).filter((r) => r.day.slice(8) <= until)) },
            days: daysOf(month).map((day) => ({ day, future: day > today, ...sum(kept(thisMonth.filter((r) => r.day === day))) })),
        },
        months: monthKeys(current, 12).map((key) => { const m = byMonth.find((x) => x.key === key); return { key, total: m?.total || 0, count: m?.count || 0 }; }),
        first: first ? first.slice(0, 7) : current,
    });
});
