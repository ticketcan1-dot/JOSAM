'use client';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api, whileVisible } from '@/lib/client';
import { dayText, monthName, shiftMonth } from '@/lib/dates';
import { money, plural } from '@/lib/format';
import OrderCard from '@/components/staff/OrderCard';
import { useAdmin } from './Shell';
import { Loading, Page } from './ui';
import styles from './Calendar.module.css';

const WEEK = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const short = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

/** The orders of one day. Their status can still be corrected here. */
function Day({ day, onChanged }) {
    const { save } = useAdmin();
    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    useEffect(() => {
        let closed = false;
        const load = () => api(`/api/admin/orders?day=${day}`).then((d) => { if (!closed) { setData(d); setError(null); } }, (e) => { if (!closed) setError(e.message); });
        load();
        const stop = whileVisible(load, () => 20000);
        return () => { closed = true; stop(); };
    }, [day]);
    if (!data) return <Loading error={error} retry={() => window.location.reload()} />;

    const kept = data.orders.filter((o) => o.status !== 'cancelled');
    const setStatus = async (id, status) => {
        const saved = await save(`/api/staff/orders/${id}`, { method: 'PATCH', body: { status } });
        if (!saved) return;
        setData((d) => ({ ...d, orders: d.orders.map((o) => (o._id === id ? saved : o)) }));
        onChanged();
    };
    return (
        <>
            <p className={styles.sum}>{data.orders.length ? `${money(kept.reduce((t, o) => t + o.totalAmount, 0), data.currency)}, ${plural(kept.length, 'commande')}` : 'Aucune commande ce jour-là.'}</p>
            <div className={styles.orders}>{data.orders.map((o) => <OrderCard key={o._id} order={o} currency={data.currency} onStatus={setStatus} />)}</div>
        </>
    );
}

/** A month at a glance: what each day brought in. Touching a day shows its orders. */
export default function Calendar() {
    const [month, setMonth] = useState(null); // null: the month in progress
    const [day, setDay] = useState(null); // null: today
    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let closed = false;
        api(`/api/admin/dashboard${month ? `?month=${month}` : ''}`).then((d) => { if (!closed) { setData(d); setError(null); } }, (e) => { if (!closed) setError(e.message); });
        return () => { closed = true; };
    }, [month, attempt]);
    if (!data) return <Loading error={error} retry={() => setAttempt((n) => n + 1)} />;

    const { month: m, first, currency, today } = data;
    const best = Math.max(...m.days.map((d) => d.total), 1);
    const before = (new Date(`${m.days[0].day}T12:00:00Z`).getUTCDay() + 6) % 7; // empty cells before the 1st: the week starts on Monday
    const chosen = day?.startsWith(m.key) ? day : m.current ? today.day : null;
    const go = (by) => { const key = shiftMonth(m.key, by); setMonth(key === today.day.slice(0, 7) ? null : key); setDay(null); };

    return (
        <Page first="Calendrier" second="des commandes">
            {error && <p className={styles.error} role="alert">{error}</p>}
            <div className={styles.columns}>
                <section aria-label={monthName(m.key)}>
                    <header className={styles.month}>
                        <button type="button" aria-label="Mois précédent" disabled={m.key <= first} onClick={() => go(-1)}><ChevronLeft size={24} /></button>
                        <h2 aria-live="polite">{monthName(m.key)}</h2>
                        <button type="button" aria-label="Mois suivant" disabled={m.current} onClick={() => go(1)}><ChevronRight size={24} /></button>
                    </header>
                    <div className={styles.week} aria-hidden="true">{WEEK.map((d) => <span key={d}>{d.slice(0, 3)}</span>)}</div>
                    <div className={styles.grid}>
                        {m.days.map((d, i) => (
                            <button key={d.day} type="button" disabled={d.future} aria-pressed={d.day === chosen} data-today={d.day === today.day || undefined} onClick={() => setDay(d.day)}
                                style={{ gridColumnStart: i ? undefined : before + 1, '--part': d.total / best }}
                                aria-label={`${dayText(d.day)} : ${money(d.total, currency)}, ${plural(d.count, 'commande')}`}>
                                <b>{i + 1}</b>
                                {d.count > 0 && <><strong>{short.format(d.total)}</strong><small>{plural(d.count, 'commande')}</small></>}
                            </button>
                        ))}
                    </div>
                    <p className={styles.total}>Total du mois : <strong>{money(m.total, currency)}</strong>, {plural(m.count, 'commande')}</p>
                </section>
                <section className={styles.day}>
                    {chosen ? <><h2>{dayText(chosen)}</h2><Day key={chosen} day={chosen} onChanged={() => setAttempt((n) => n + 1)} /></> : <p className={styles.sum}>Touchez un jour pour voir ses commandes.</p>}
                </section>
            </div>
        </Page>
    );
}
