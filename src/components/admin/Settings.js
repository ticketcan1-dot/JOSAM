'use client';
import { useEffect, useState } from 'react';
import { signOut } from 'next-auth/react';
import { useData } from '@/lib/use-data';
import ManagerCard from './ManagerCard';
import Managers from './Managers';
import { useAdmin } from './Shell';
import { Field, Loading, Page, Toggle } from './ui';
import form from './ProductForm.module.css';
import styles from './Settings.module.css';

/** What this page changes: the rest belongs to « Page d'accueil ». */
const fields = ({ filmDishes, featured, photos, acceptsOrders, ...cafe }) => cafe;

export default function Settings() {
    const { save } = useAdmin();
    const settings = useData('/api/admin/settings');
    const [data, setData] = useState(null); // the fields of the form
    const [busy, setBusy] = useState(false);
    const cafe = settings.data?.cafe;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    useEffect(() => { if (cafe) setData((d) => d || fields(cafe)); }, [cafe]);
    if (!data) return <Loading error={settings.error} retry={settings.load} />;

    const input = (key) => ({ value: data[key] ?? '', onChange: (e) => setData((d) => ({ ...d, [key]: e.target.value })) });
    const dirty = JSON.stringify(data) !== JSON.stringify(fields(cafe));

    const send = async (body, message) => {
        setBusy(true);
        const saved = await save('/api/admin/settings', { method: 'PATCH', body }, message);
        setBusy(false);
        if (!saved) return;
        settings.set(() => saved);
        if (!('acceptsOrders' in body)) setData(fields(saved.cafe));
    };

    return (
        <Page first="Réglages" second="du restaurant">
            <div className={styles.orders}>
                <div>
                    <h2>{cafe.acceptsOrders ? 'Les commandes sont ouvertes' : 'Les commandes sont fermées'}</h2>
                    <p>{cafe.acceptsOrders ? 'Les clients reçoivent un code en ouvrant leur panier.' : 'La carte reste visible, mais les paniers n’ont pas de code.'}</p>
                </div>
                <Toggle checked={cafe.acceptsOrders} disabled={busy} label="Commandes ouvertes" onChange={(acceptsOrders) => send({ acceptsOrders }, acceptsOrders ? 'Commandes ouvertes.' : 'Commandes fermées.')} />
            </div>

            <ManagerCard />
            {settings.data.owner && <Managers />}

            <form className={styles.form} onSubmit={(e) => { e.preventDefault(); send(data, 'Réglages enregistrés.'); }}>
                <section>
                    <h2>Le restaurant</h2>
                    <div className={form.fields}>
                        <Field label="Nom"><input {...input('name')} required maxLength={80} /></Field>
                        <Field label="Monnaie"><input {...input('currency')} required maxLength={6} /></Field>
                        <Field label="Adresse" wide><input {...input('address')} autoComplete="street-address" /></Field>
                        <Field label="Ville"><input {...input('city')} /></Field>
                        <Field label="Téléphone"><input {...input('phone')} inputMode="tel" /></Field>
                        <Field label="Horaires" wide><textarea {...input('openingHours')} rows={3} maxLength={400} placeholder={'Lundi au vendredi, 8 h à 22 h\nSamedi et dimanche, 9 h à 23 h'} /></Field>
                        <Field label="Instagram" wide><input {...input('instagram')} placeholder="@votrerestaurant" maxLength={60} /></Field>
                        <Field label="Présentation" wide><textarea {...input('description')} rows={2} maxLength={600} /></Field>
                    </div>
                </section>
                {dirty && <div className={styles.save}><button className="btn" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer les réglages'}</button></div>}
            </form>

            <div className={styles.end}>
                <button type="button" className="btn btn--ligne" onClick={() => signOut({ redirectTo: '/admin/login' })}>Se déconnecter</button>
            </div>
        </Page>
    );
}
