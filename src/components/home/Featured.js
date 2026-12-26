'use client';
import Title from '@/components/brand/Title';
import NavLink from '@/components/site/NavLink';
import ProductCard from '@/components/menu/ProductCard';
import { useSite } from '@/components/site/Site';
import styles from './Featured.module.css';

/** The products chosen in the admin (« Page d'accueil »), in their order. */
export default function Featured() {
    const { menu } = useSite();
    const dishes = menu.featured.map((id) => menu.dishes.find((d) => d._id === id)).filter(Boolean);
    if (!dishes.length) return null;
    return (
        <section className={styles.section}>
            <Title first="Les plus" second="demandés" className={styles.title} />
            <ul className={styles.track}>{dishes.map((d) => <li key={d._id}><ProductCard dish={d} /></li>)}</ul>
            <NavLink href="/carte" className={`btn ${styles.all}`}>Voir toute la carte</NavLink>
        </section>
    );
}
