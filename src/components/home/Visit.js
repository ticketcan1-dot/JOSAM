'use client';
import { MAP } from '@/content/brand';
import { FullLogo } from '@/components/brand/Logo';
import Title from '@/components/brand/Title';
import Photo from '@/components/Photo';
import NavLink from '@/components/site/NavLink';
import { useSite } from '@/components/site/Site';
import { framed } from '@/lib/framed';
import styles from './Visit.module.css';

const maps = (query) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

export default function Visit() {
    const { cafe } = useSite().menu;
    const place = [cafe.address, cafe.city].filter(Boolean).join(', ');
    const instagram = cafe.instagram.replace(/^@|^https?:\/\/(www\.)?instagram\.com\//g, '').replace(/[/?].*$/, '');
    const photo = cafe.photos.lieu;
    return (
        <footer className={styles.visit}>
            <div className={styles.photo}><Photo src={photo?.url || '/brand/facade.webp'} alt={`La terrasse de ${cafe.name}`} sizes="(min-width: 900px) 50vw, 100vw" style={framed(photo)} /></div>
            <div className={styles.text}>
                <Title first="On vous" second="garde une place" />
                <address className={styles.facts}>
                    {place && <p>{place}</p>}
                    <a href={maps(cafe.address ? `${cafe.name} ${place}` : MAP)} target="_blank" rel="noreferrer">Ouvrir le plan</a>
                    {cafe.openingHours && <p className={styles.hours}>{cafe.openingHours}</p>}
                    {cafe.phone && <a href={`tel:${cafe.phone.replace(/[^\d+]/g, '')}`}>{cafe.phone}</a>}
                    {instagram && <a href={`https://www.instagram.com/${instagram}`} target="_blank" rel="noreferrer">@{instagram}</a>}
                </address>
                <NavLink href="/carte" className="btn btn--sable">Composer ma commande</NavLink>
                <div className={styles.end}>
                    <FullLogo className={styles.logo} />
                    <p><a href="/serveur">Espace serveur</a><a href="/admin">Espace gérant</a></p>
                </div>
            </div>
        </footer>
    );
}
