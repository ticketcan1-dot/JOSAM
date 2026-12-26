'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { COLORS } from '@/content/brand';
import { filmImage } from '@/content/film';
import { hasPrice, money } from '@/lib/format';
import { FullLogo, Petal } from '@/components/brand/Logo';
import { LOGO_HEIGHT, LOGO_WIDTH } from '@/content/logo';
import NavLink from '@/components/site/NavLink';
import { useSite } from '@/components/site/Site';
import { LENGTH, SCENES, openAt, progressAt, restAt, sceneAt, timeAt } from './timeline';
import styles from './Hero.module.css';

/** The logo takes as much room as a wide one, whatever its shape. */
const LOGO_SCALE = Math.sqrt(LOGO_WIDTH / LOGO_HEIGHT / 4.7);
const [FOND, NUIT] = SCENES[0].room || [COLORS.fond, COLORS.nuit];
const VARS = { '--fond': FOND, '--nuit': NUIT, '--ombre': COLORS.ombre, '--clair': COLORS.clair, '--length': LENGTH, '--logo-scale': LOGO_SCALE.toFixed(3) };

/** Each scene shows a product (see lib/menu.js) and, as its title, the collection of this product. */
function useScenes(menu) {
    return useMemo(() => SCENES.map((scene) => {
        const dish = menu.dishes.find((d) => d._id === menu.film[scene.key]) || null;
        const category = menu.collections.find((c) => (dish ? c._id === dish.collection : c.name === scene.label)) || null;
        return { ...scene, dish, category, name: category?.name || dish?.name || scene.label, count: category ? menu.dishes.filter((d) => d.collection === category._id).length : 0 };
    }), [menu]);
}

/**
 * The opening of the home page: the film goes forward with the scroll and shows one collection per scene.
 * It follows the finger and never moves alone: it also plays when the iPhone has « Réduire les animations ».
 * Without WebGL it is drawn more simply; on a very old phone the first picture stays.
 */
export default function Hero() {
    const { menu, currency, quickAdd, openDish } = useSite();
    const scenes = useScenes(menu);
    const root = useRef(null);
    const stage = useRef(null);
    const poster = useRef(null);
    const logo = useRef(null);
    const canvas = useRef(null);
    const captions = useRef(null);
    const [ready, setReady] = useState(false);
    const [mode, setMode] = useState('film'); // film | simple (no WebGL) | still (no film on this device)
    const [active, setActive] = useState(SCENES[0].key);

    useEffect(() => {
        let player, closed = false;
        const cleanups = [];
        const fail = () => {
            if (closed) return;
            setReady(false);
            setMode(mode === 'film' ? 'simple' : 'still');
        };

        (async () => {
            if (mode === 'still') return;
            if (!window.createImageBitmap) return setMode('still');
            const { default: Player } = await import('./player');
            const box = root.current, view = stage.current;
            if (closed || !box || !view) return;
            const network = navigator.connection;
            // The texts and the logo follow the picture on screen, not the finger: everything moves together
            const paint = (progress) => {
                const set = (name, value) => view.style.setProperty(name, value.toFixed(3));
                set('--away', Math.min(1, (progress * LENGTH) / 24));
                set('--open', openAt(timeAt(progress)));
                set('--end', Math.max(0, 1 - ((1 - progress) * LENGTH) / 24));
                setActive(sceneAt(progress));
            };
            try {
                player = new Player(canvas.current, {
                    poster: poster.current,
                    logo: logo.current,
                    captions: captions.current,
                    simple: mode === 'simple',
                    onFail: fail,
                    onReady: () => setReady(true),
                    onMove: paint,
                    coarse: Boolean(network?.saveData || /2g/.test(network?.effectiveType || '')),
                });
            } catch {
                return fail();
            }

            const progressNow = () => {
                const r = box.getBoundingClientRect();
                return -r.top / (r.height - view.offsetHeight);
            };
            const onScroll = () => player.setProgress(progressNow());
            onScroll();
            player.shown = player.progress; // page opened again in the middle of the film: no way back to the start
            paint(player.progress);

            // The finger is lifted between two products: the page goes on by itself to the next one
            let last = window.scrollY, direction = 1, fingers = 0, timer = 0;
            const settle = () => {
                const progress = progressNow();
                if (fingers || progress <= 0 || progress >= 1) return;
                const target = restAt(progress, direction);
                if (target !== null) window.scrollTo({ top: box.offsetTop + target * (box.offsetHeight - view.offsetHeight), behavior: 'smooth' });
            };
            const wait = () => {
                clearTimeout(timer);
                timer = setTimeout(settle, 110);
            };
            const onMove = () => {
                if (Math.abs(window.scrollY - last) > 1) direction = window.scrollY > last ? 1 : -1;
                last = window.scrollY;
                onScroll();
                wait();
            };
            const onTouch = (e) => {
                fingers = e.touches.length;
                if (!fingers) wait();
            };
            const touches = ['touchstart', 'touchend', 'touchcancel'];
            for (const name of touches) window.addEventListener(name, onTouch, { passive: true });
            const visible = new IntersectionObserver(([entry]) => (entry.isIntersecting && !document.hidden ? player.start() : player.stop()));
            visible.observe(box);
            const size = new ResizeObserver(() => { player.resize(); onScroll(); });
            for (const el of [canvas.current, poster.current, captions.current]) if (el) size.observe(el);
            const onVisibility = () => {
                const r = box.getBoundingClientRect();
                if (document.hidden) player.stop();
                else if (r.bottom > 0 && r.top < window.innerHeight) player.start();
            };
            const onPointer = (e) => { if (e.pointerType === 'mouse') player.setTilt((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1); };
            window.addEventListener('scroll', onMove, { passive: true });
            window.addEventListener('pointermove', onPointer, { passive: true });
            document.addEventListener('visibilitychange', onVisibility);
            cleanups.push(() => {
                visible.disconnect();
                size.disconnect();
                clearTimeout(timer);
                window.removeEventListener('scroll', onMove);
                for (const name of touches) window.removeEventListener(name, onTouch);
                window.removeEventListener('pointermove', onPointer);
                document.removeEventListener('visibilitychange', onVisibility);
            });
        })();

        return () => {
            closed = true;
            cleanups.forEach((c) => c());
            player?.dispose();
        };
    }, [mode]);

    const jump = (i) => {
        const box = root.current, [from, to] = SCENES[i].hold;
        window.scrollTo({ top: box.offsetTop + (i ? progressAt((from + to) / 2) : 0) * (box.offsetHeight - stage.current.offsetHeight), behavior: 'smooth' });
    };
    const [left, top, right, bottom] = SCENES[0].box;

    return (
        <section ref={root} className={styles.hero} data-mode={mode} style={VARS} aria-label="JOSAM">
            <div ref={stage} className={styles.stage} data-ready={ready || undefined} data-scene={active || undefined}>
                {/* The first picture is in the page from the first second; the film starts exactly on it */}
                <div className={styles.table}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img ref={poster} className={styles.poster} src={filmImage(0)} alt="Pizza aux crevettes et courgettes devant le feu de bois" fetchPriority="high"
                        style={{ '--left': left, '--top': top, '--right': right, '--bottom': bottom, '--tall': 16 / 9 }} />
                </div>
                <canvas key={mode} ref={canvas} className={styles.canvas} aria-hidden="true" />
                <div className={styles.shade} aria-hidden="true" />
                <div className={styles.veil} aria-hidden="true" />

                <h1 className={styles.brand}>
                    <span ref={logo} className={styles.logo}><FullLogo title="JOSAM, café-restaurant" /></span>
                </h1>

                <ol ref={captions} className={styles.scenes}>
                    {scenes.map((scene) => {
                        const on = active === scene.key, tab = on ? 0 : -1, sold = scene.dish && hasPrice(scene.dish);
                        return (
                            <li key={scene.key} data-key={scene.key} className={styles.scene} data-on={on || undefined}>
                                <h2>{scene.name}</h2>
                                <p className={styles.line}>{scene.line}</p>
                                {scene.dish && (
                                    <button type="button" className={styles.dish} tabIndex={tab} onClick={() => openDish(scene.dish._id)}>
                                        {scene.dish.name}{sold && <>, <strong>{money(scene.dish.price, currency)}</strong></>}
                                    </button>
                                )}
                                <div className={styles.buy}>
                                    <NavLink href={scene.category ? `/carte#c-${scene.category._id}` : '/carte'} className="btn btn--sable" tabIndex={tab}>
                                        {scene.count > 1 ? `Voir les ${scene.count} produits` : 'Voir la carte'}
                                    </NavLink>
                                    {sold && (
                                        <button type="button" className="btn btn--ligne" tabIndex={tab} aria-label={`Ajouter ${scene.dish.name} au panier`} onClick={(e) => quickAdd(scene.dish, e.currentTarget)}>
                                            <Plus size={20} aria-hidden="true" /> Ajouter
                                        </button>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ol>

                <nav className={styles.steps} aria-label="Catégories">
                    {scenes.map((scene, i) => (
                        <button key={scene.key} type="button" aria-current={active === scene.key || undefined} onClick={() => jump(i)}><Petal /><span>{scene.name}</span></button>
                    ))}
                </nav>
            </div>
        </section>
    );
}
