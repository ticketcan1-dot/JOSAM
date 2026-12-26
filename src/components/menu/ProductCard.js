'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { hasPrice, priceOf } from '@/lib/format';
import Photo from '@/components/Photo';
import { useSite } from '@/components/site/Site';
import styles from './ProductCard.module.css';

/** Every photo has the same 4:5 frame, where a photo of 1200 x 1500 is shown whole. The name and the price stand under it. */
export default function ProductCard({ dish, priority = false }) {
    const { currency, openDish, quickAdd } = useSite();
    const [added, setAdded] = useState(0);
    const photo = useRef(null);

    useEffect(() => {
        if (!added) return;
        const timer = setTimeout(() => setAdded(0), 1300);
        return () => clearTimeout(timer);
    }, [added]);

    return (
        <article className={styles.card}>
            <button type="button" className={styles.open} onClick={() => openDish(dish._id)} aria-label={`${dish.name}, ${priceOf(dish, currency)}. Voir le détail`}>
                <span ref={photo} className={styles.photo}>
                    <Photo src={dish.image} priority={priority} sizes="(min-width: 900px) 23vw, 40vw" className={styles.image} />
                    {dish.tags.includes('Nouveau') && <span className={styles.tag}>Nouveau</span>}
                </span>
                <span className={styles.name}>{dish.name}</span>
                <span className={styles.price}>{priceOf(dish, currency)}</span>
            </button>
            {hasPrice(dish) && <button type="button" className={styles.add} data-added={added || undefined} aria-label={`Ajouter ${dish.name} au panier`}
                onClick={() => { quickAdd(dish, photo.current); setAdded((n) => n + 1); }}>
                {added ? <Check size={22} strokeWidth={2.6} aria-hidden="true" /> : <Plus size={22} strokeWidth={2.4} aria-hidden="true" />}
            </button>}
        </article>
    );
}
