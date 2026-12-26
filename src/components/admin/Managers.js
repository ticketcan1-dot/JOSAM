'use client';
import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Plus } from 'lucide-react';
import { useData } from '@/lib/use-data';
import { useAdmin } from './Shell';
import { Field, Panel, Sure } from './ui';
import form from './ProductForm.module.css';
import styles from './Access.module.css';
import room from './Room.module.css';

/** The managers' accounts, created by the owner: each one signs in with their own e-mail and password. */
export default function Managers() {
    const { save } = useAdmin();
    const accounts = useData('/api/admin/managers');
    const [editing, setEditing] = useState(null); // an account, "new" or null
    const [busy, setBusy] = useState(false);
    const isNew = editing === 'new';

    const submit = async (event) => {
        const body = Object.fromEntries(new FormData(event.currentTarget));
        setBusy(true);
        const saved = await save(isNew ? '/api/admin/managers' : `/api/admin/managers/${editing._id}`, { method: isNew ? 'POST' : 'PATCH', body }, isNew ? 'Compte créé.' : 'Mot de passe changé.');
        setBusy(false);
        if (!saved) return;
        setEditing(null);
        accounts.load();
    };

    return (
        <section className={styles.mine}>
            <h2>Les comptes des gérants</h2>
            <p>Un gérant a le même espace que vous, avec son e-mail et son mot de passe. Vous seul voyez cette liste.</p>
            {accounts.error && <p role="alert">{accounts.error}</p>}
            {accounts.data?.length > 0 && (
                <ul className={`${room.team} ${styles.accounts}`}>
                    {accounts.data.map((a) => (
                        <li key={a._id}>
                            <p><strong>{a.name}</strong><span>{a.email}</span></p>
                            <button type="button" className="btn btn--ligne" onClick={() => setEditing(a)}>Mot de passe</button>
                            <Sure label="Supprimer" question="Supprimer ce compte ?" onConfirm={async () => { if (await save(`/api/admin/managers/${a._id}`, { method: 'DELETE' }, `${a.name} n’a plus accès.`)) accounts.load(); }} />
                        </li>
                    ))}
                </ul>
            )}
            <button type="button" className="btn btn--ligne" onClick={() => setEditing('new')}><Plus size={20} aria-hidden="true" /> Ajouter un gérant</button>
            <AnimatePresence>
                {editing && (
                    <Panel title={isNew ? 'Nouveau gérant' : `Mot de passe de ${editing.name}`} onClose={() => setEditing(null)} onSubmit={submit} footer={<button className="btn" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>}>
                        <div className={form.fields}>
                            {isNew && <Field label="Nom" wide><input name="name" required maxLength={80} autoComplete="off" /></Field>}
                            {isNew && <Field label="E-mail" wide><input name="email" type="email" required autoComplete="off" /></Field>}
                            <Field label="Mot de passe" wide hint="8 caractères minimum. Donnez-le-lui en main propre."><input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" /></Field>
                        </div>
                    </Panel>
                )}
            </AnimatePresence>
        </section>
    );
}
