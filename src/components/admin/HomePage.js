'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Reorder, useDragControls } from 'framer-motion';
import { X } from 'lucide-react';
import { FPS, FRAMES, SCENES, filmImage } from '@/content/film';
import { framed } from '@/lib/framed';
import { useData } from '@/lib/use-data';
import Photo from '@/components/Photo';
import Photos from './Photos';
import { useAdmin } from './Shell';
import { Handle, Loading, Page } from './ui';
import list from './List.module.css';
import styles from './Settings.module.css';

/** The image that shows a scene best: the middle of its pause. */
const thumb = ({ hold: [from, to] }) => {
    const away = (i) => Math.abs(FRAMES[i] / FPS - (from + to) / 2);
    return filmImage(FRAMES.reduce((best, _, i) => (away(i) < away(best) ? i : best), 0));
};

function Pick({ dish, onMove, onRemove }) {
    const controls = useDragControls();
    return (
        <Reorder.Item value={dish._id} as="li" className={list.row} dragListener={false} dragControls={controls}>
            <Handle controls={controls} label={dish.name} onMove={onMove} />
            <div className={list.open}>
                <span className={list.thumb}><Photo src={dish.image} sizes="80px" /></span>
                <span className={list.what}><strong>{dish.name}</strong>{dish.isActive === false && <span>masqué : vos clients ne le voient pas</span>}</span>
            </div>
            <button type="button" className={styles.remove} aria-label={`Retirer ${dish.name}`} onClick={onRemove}><X size={20} /></button>
        </Reorder.Item>
    );
}

/** What the home page shows: the film, the favourite products, the photo of the place. */
export default function HomePage() {
    const { save } = useAdmin();
    const settings = useData('/api/admin/settings');
    const dishes = useData('/api/admin/dishes');
    const [data, setData] = useState(null);
    const [busy, setBusy] = useState(false);
    const [uploading, setUploading] = useState(false);
    const cafe = settings.data?.cafe;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    useEffect(() => { if (cafe) setData((d) => d || { filmDishes: cafe.filmDishes, featured: cafe.featured, photos: cafe.photos }); }, [cafe]);
    if (!data || !dishes.data) return <Loading error={settings.error || dishes.error} retry={() => { settings.load(); dishes.load(); }} />;

    const set = (key, value) => setData((d) => ({ ...d, [key]: typeof value === 'function' ? value(d[key]) : value }));
    const picked = data.featured.map((id) => dishes.data.find((d) => d._id === id)).filter(Boolean);
    const dirty = ['filmDishes', 'featured', 'photos'].some((key) => JSON.stringify(data[key]) !== JSON.stringify(cafe[key]));
    const place = data.photos.lieu;
    const move = (index, step) => set('featured', () => {
        const next = picked.map((d) => d._id);
        const [item] = next.splice(index, 1);
        next.splice(Math.max(0, Math.min(picked.length - 1, index + step)), 0, item);
        return next;
    });

    const submit = async (event) => {
        event.preventDefault();
        setBusy(true);
        const saved = await save('/api/admin/settings', { method: 'PATCH', body: { ...data, featured: picked.map((d) => d._id) } }, 'Page d’accueil enregistrée.');
        setBusy(false);
        if (!saved) return;
        settings.set(() => saved);
        setData({ filmDishes: saved.cafe.filmDishes, featured: saved.cafe.featured, photos: saved.cafe.photos });
    };

    return (
        <Page first="Page d’accueil" second="ce que voient vos clients">
            <form className={`${styles.form} ${styles.home}`} onSubmit={submit}>
                <section>
                    <h2>Le film</h2>
                    <p>Pour chaque scène, choisissez le produit montré. Sa collection donne le titre.</p>
                    <div className={styles.scenes}>
                        {SCENES.map((scene) => {
                            const same = dishes.data.find((d) => d.name.toLowerCase() === scene.dish.toLowerCase());
                            return (
                                <label key={scene.key}>
                                    <span className={styles.image}><Image src={thumb(scene)} alt="" fill sizes="190px" style={{ objectFit: 'cover', objectPosition: '50% 56%' }} /></span>
                                    <span>{scene.label}</span>
                                    <select value={data.filmDishes[scene.key] || ''} onChange={(e) => set('filmDishes', (f) => ({ ...f, [scene.key]: e.target.value }))}>
                                        <option value="">{same ? `${same.name} (automatique)` : 'Aucun produit'}</option>
                                        {dishes.data.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                                    </select>
                                </label>
                            );
                        })}
                    </div>
                </section>

                <section>
                    <h2>Les plus demandés</h2>
                    <p>Ces produits sont mis en avant, dans cet ordre.</p>
                    <Reorder.Group as="ul" axis="y" values={picked.map((d) => d._id)} onReorder={(next) => set('featured', next)} className={list.list}>
                        {picked.map((d, i) => <Pick key={d._id} dish={d} onMove={(step) => move(i, step)} onRemove={() => set('featured', (l) => l.filter((id) => id !== d._id))} />)}
                    </Reorder.Group>
                    <select className={styles.add} value="" aria-label="Ajouter un produit" onChange={(e) => set('featured', (l) => [...l, e.target.value])}>
                        <option value="">Ajouter un produit…</option>
                        {dishes.data.filter((d) => !data.featured.includes(d._id)).map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                    </select>
                </section>

                <section>
                    <h2>La photo du lieu</h2>
                    <p>En bas de la page d’accueil. Sans photo, celle de la terrasse est utilisée.</p>
                    <div className={styles.place}>
                        <Photos max={1} value={place ? [place.url] : []} onBusy={setUploading} onChange={(v) => set('photos', (p) => {
                            const [url] = typeof v === 'function' ? v(p.lieu ? [p.lieu.url] : []) : v;
                            return url ? { lieu: { url, x: 50, y: 50, z: 1 } } : {};
                        })} />
                        {place && (
                            <div className={styles.framing}>
                                <div className={styles.window}><Photo src={place.url} sizes="320px" style={framed(place)} /></div>
                                {[['x', 'Gauche ou droite', 0, 100, 1], ['y', 'Haut ou bas', 0, 100, 1], ['z', 'Zoom', 1, 3, 0.05]].map(([key, label, min, max, step]) => (
                                    <label key={key}><span>{label}</span><input type="range" min={min} max={max} step={step} value={place[key]} onChange={(e) => set('photos', (p) => ({ lieu: { ...p.lieu, [key]: Number(e.target.value) } }))} /></label>
                                ))}
                            </div>
                        )}
                    </div>
                </section>
                {dirty && <div className={styles.save}><button className="btn" disabled={busy || uploading}>{busy ? 'Enregistrement…' : 'Enregistrer la page d’accueil'}</button></div>}
            </form>
        </Page>
    );
}
