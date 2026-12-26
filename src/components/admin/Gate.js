'use client';
import { useState } from 'react';
import Link from 'next/link';
import { signOut } from 'next-auth/react';
import { QrCode } from 'lucide-react';
import { signInWithBadge, tryToSignIn } from '@/lib/badge-sign-in';
import { readBadge } from '@/lib/code-text';
import { useWedge } from '@/lib/use-wedge';
import Logo from '@/components/brand/Logo';
import Title from '@/components/brand/Title';
import BadgeScanner from '@/components/staff/BadgeScanner';
import door from '@/components/staff/Door.module.css';
import styles from './Gate.module.css';

const Frame = ({ first, second, children }) => (
    <main className={door.door}>
        <Link href="/" className={styles.home} aria-label="Voir le site"><Logo className={door.logo} /></Link>
        <Title as="h1" size="xl" first={first} second={second} className={styles.title} />
        {children}
    </main>
);

export function Login({ next, email = '', message = null }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(message);
    const [camera, setCamera] = useState(false);
    const submit = async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy(true);
        setError(null);
        const problem = await tryToSignIn('credentials', { email: form.get('email'), password: form.get('password') }, 'E-mail ou mot de passe incorrect.');
        if (!problem) return window.location.replace(next);
        setBusy(false);
        setError(problem);
    };
    const withCard = async (code) => {
        const problem = await signInWithBadge(code, 'manager');
        if (!problem) window.location.replace(next);
        return problem;
    };
    useWedge(async (code) => setError(await withCard(code)), readBadge);
    return (
        <Frame first="Espace" second="gérant">
            <form className={`${door.form} ${styles.form}`} onSubmit={submit}>
                <label><span>E-mail</span><input name="email" type="email" required autoComplete="username" defaultValue={email} /></label>
                <label><span>Mot de passe</span><input name="password" type="password" required autoComplete="current-password" /></label>
                {error && <p className={door.error} role="alert">{error}</p>}
                <div className={door.row}>
                    <button className="btn btn--sable" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button>
                    <button type="button" className="btn btn--ligne" onClick={() => setCamera(true)}><QrCode size={21} aria-hidden="true" /> Scanner mon code</button>
                </div>
            </form>
            <a className={door.manager} href="/serveur">Espace serveur</a>
            {camera && <BadgeScanner onCode={withCard} onClose={() => setCamera(false)} />}
        </Frame>
    );
}

/** The site runs, but nothing links it to the database yet. */
export function Connect({ missing }) {
    return (
        <Frame first="Reliez" second="votre base">
            <div className={`${door.guest} ${styles.connect}`}>
                <p>Le site montre une carte d’exemple. Pour gérer vos produits et recevoir des commandes, ajoutez ces valeurs chez votre hébergeur (Vercel, Settings, Environment Variables) :</p>
                <ul>{missing.map((name) => <li key={name}>{name}</li>)}</ul>
                <p>Relancez ensuite la mise en ligne, puis revenez ici.</p>
                <Link href="/" className="btn btn--sable">Voir le site</Link>
            </div>
        </Frame>
    );
}

export function Refused({ message }) {
    return (
        <Frame first="Accès" second="impossible">
            <div className={door.guest}>
                <p>{message}</p>
                <div className={door.row}>
                    <button type="button" className="btn btn--sable" onClick={() => window.location.reload()}>Réessayer</button>
                    <button type="button" className="btn btn--ligne" onClick={() => signOut({ redirectTo: '/admin/login' })}>Changer de compte</button>
                </div>
            </div>
        </Frame>
    );
}
