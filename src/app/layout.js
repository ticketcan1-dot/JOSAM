import localFont from 'next/font/local';
import { SITE_ORIGIN } from '@/lib/site';
import './globals.css';

const display = localFont({ src: '../fonts/marcellus.woff2', weight: '400', variable: '--font-display', display: 'swap' });
const text = localFont({
    src: [
        { path: '../fonts/alegreya-sans-400.woff2', weight: '400' },
        { path: '../fonts/alegreya-sans-500.woff2', weight: '500' },
        { path: '../fonts/alegreya-sans-700.woff2', weight: '700' },
    ],
    variable: '--font-text',
    display: 'swap',
});

export const metadata = {
    metadataBase: SITE_ORIGIN ? new URL(SITE_ORIGIN) : undefined,
    title: { default: 'JOSAM · Café-restaurant à Casablanca', template: '%s · JOSAM' },
    description: 'Pizzas au feu de bois, pâtes, burgers et boissons fraîches. Composez votre commande sur votre téléphone, montrez votre code, c’est commandé.',
    manifest: '/apps/client.webmanifest',
    openGraph: { siteName: 'JOSAM', locale: 'fr_FR', type: 'website' },
};

export const viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: '#01665e',
};

export default function RootLayout({ children }) {
    return (
        <html lang="fr" className={`${display.variable} ${text.variable}`}>
            <body>{children}</body>
        </html>
    );
}
