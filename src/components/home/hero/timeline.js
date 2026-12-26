import * as content from '@/content/film';

const { FPS, FRAMES, PACE } = content;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { const x = clamp(t); return x * x * x * (x * (6 * x - 15) + 10); };

const TIMES = FRAMES.map((frame) => frame / FPS); // when each image was in the video, in seconds
const LAST = TIMES.at(-1) || 0;

/** The scenes. The film opens on the first product and ends on the last one: their captions are there from the start and until the end. */
export const SCENES = content.SCENES.map((scene, i, { length }) => ({ ...scene, hold: [i ? Math.min(scene.hold[0], LAST) : 0, i < length - 1 ? Math.min(scene.hold[1], LAST) : LAST] }));

/**
 * How far to scroll (in hundredths of a screen height) to reach a second of the video. Short on purpose: one movement
 * of the finger leads from a product to the next one (see `restAt`), and the player gives the film its calm pace.
 */
function pace() {
    if (PACE) return PACE;
    const marks = [[0, 0]];
    const go = (time, speed, least) => {
        const [at, from] = marks.at(-1);
        if (time - from > 0.04) marks.push([at + Math.max(least, (time - from) * speed), time]);
    };
    SCENES.forEach(({ hold: [from, to] }, i) => {
        go(from, 13, 36);
        go(to, 0, i ? 24 : 14);
    });
    if (!SCENES.length) go(LAST, 30, 0);
    return marks.length > 1 ? marks : [[0, 0], [100, 1]];
}
const MARKS = pace();
export const LENGTH = Math.round(MARKS.at(-1)[0]);

// The pace changes gently at each mark (monotone cubic curve): the film never jerks
const paces = MARKS.slice(1).map(([at, time], i) => (time - MARKS[i][1]) / (at - MARKS[i][0]));
const slopes = MARKS.map((_, i) => (i === 0 ? paces[0] : i === paces.length ? paces.at(-1) : (2 * paces[i - 1] * paces[i]) / (paces[i - 1] + paces[i])));

/** Scroll progress (0 to 1) -> second of the video. */
export function timeAt(progress) {
    const x = clamp(progress) * MARKS.at(-1)[0];
    let i = 0;
    while (i < paces.length - 1 && MARKS[i + 1][0] <= x) i++;
    const width = MARKS[i + 1][0] - MARKS[i][0], t = (x - MARKS[i][0]) / width, u = 1 - t;
    return MARKS[i][1] * (1 + 2 * t) * u * u + slopes[i] * width * t * u * u + MARKS[i + 1][1] * t * t * (3 - 2 * t) - slopes[i + 1] * width * t * t * u;
}

/** Scroll progress at which a second of the video is shown (used to jump to a scene). */
export function progressAt(time) {
    let [low, high] = [0, 1];
    for (let k = 0; k < 24; k++) {
        const middle = (low + high) / 2;
        if (timeAt(middle) < time) low = middle; else high = middle;
    }
    return low;
}

/** Second of the video -> position in the list of images (with decimals). */
export function imageAt(time) {
    let i = 0;
    while (i < TIMES.length - 2 && TIMES[i + 1] <= time) i++;
    return i + clamp((time - TIMES[i]) / (TIMES[i + 1] - TIMES[i]));
}

/**
 * Between two products, where the page goes by itself when the finger stops: to the next product in the direction of
 * the movement. Null on a product: there, the visitor stays where they are.
 */
export function restAt(progress, direction) {
    const time = timeAt(progress);
    for (let i = 1; i < SCENES.length; i++) {
        const before = SCENES[i - 1].hold, after = SCENES[i].hold;
        if (time <= before[1] + 0.02 || time >= after[0] - 0.02) continue;
        return direction < 0 ? mix(progressAt(before[1]), progressAt(before[0]), 0.35) : mix(progressAt(after[0]), progressAt(after[1]), 0.35);
    }
    return null;
}

/** The scene whose caption is on screen, or null. */
export const sceneAt = (progress) => {
    const time = timeAt(progress);
    return SCENES.find((s) => time >= s.hold[0] - 0.001 && time <= s.hold[1] + 0.001)?.key || null;
};

/** Where the film is among the scenes: 1 = on the second one, 1.5 = halfway to the third one. */
export function sceneOf(time) {
    for (let i = 1; i < SCENES.length; i++) {
        const from = SCENES[i - 1].hold[1], to = SCENES[i].hold[0];
        if (time < to) return i - 1 + clamp((time - from) / (to - from));
    }
    return SCENES.length - 1;
}

/** 0 during a scene, 1 between two scenes, when the picture fills the whole screen. */
export function openAt(time) {
    for (let i = 1; i < SCENES.length; i++) {
        const from = SCENES[i - 1].hold[1] - 0.33, to = SCENES[i].hold[0] + 0.17, half = (to - from) / 2;
        if (time > from && time < to) return smooth((time - from) / Math.min(1.17, half)) * smooth((to - time) / Math.min(1, half));
    }
    return 0;
}
