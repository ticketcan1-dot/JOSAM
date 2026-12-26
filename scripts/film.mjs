// Turns a vertical video into the film of the home page, which follows the customer's finger. Needs ffmpeg.
//   npm run film -- ma-video.mp4            makes the images and their movement, then writes FPS, FRAMES and VERSION
//   npm run film -- ma-video.mp4 --essai    changes nothing in the site: only measures the video and draws its sheet
//   npm run film -- --scenes                draws the scenes written in src/content/film.js, to check their box
// The drawings to look at go to .film/
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const [WIDTH, HEIGHT] = [810, 1440];
const SITE = fileURLToPath(new URL('..', import.meta.url));
const FILM = join(SITE, 'public/film'), DESK = join(SITE, '.film'), LIST = join(SITE, 'src/content/film.js');
const run = (command, args, options) => execFileSync(command, args, { maxBuffer: 2 ** 30, stdio: ['ignore', 'pipe', 'inherit'], ...options });
const stop = (message) => { console.error(message); process.exit(1); };
const image = (i) => join(FILM, `${String(i).padStart(3, '0')}.webp`);
const each = (list, work) => Promise.all(Array.from({ length: 4 }, async (_, lane) => { for (let i = lane; i < list.length; i += 4) await work(list[i], i); }));

/** Pictures side by side, each with a line of text under it. */
async function sheet(file, pictures, columns, [w, h] = [180, 320]) {
    const tiles = await Promise.all(pictures.map(async ({ input, text, box }, i) => {
        const frame = box ? `<rect x="${box[0] * w}" y="${box[1] * h}" width="${(box[2] - box[0]) * w}" height="${(box[3] - box[1]) * h}" fill="none" stroke="#ff3b6b" stroke-width="3"/>` : '';
        const over = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + 26}">${frame}<text x="4" y="${h + 19}" font-family="sans-serif" font-size="16" fill="#fff">${text}</text></svg>`);
        const tile = await sharp(input).resize(w, h, { fit: 'cover' }).extend({ bottom: 26, background: '#111' }).composite([{ input: over }]).png().toBuffer();
        return { input: tile, left: (i % columns) * (w + 6), top: Math.floor(i / columns) * (h + 32) };
    }));
    mkdirSync(DESK, { recursive: true });
    await sharp({ create: { width: columns * (w + 6), height: Math.ceil(tiles.length / columns) * (h + 32), channels: 3, background: '#111' } }).composite(tiles).jpeg({ quality: 86 }).toFile(join(DESK, file));
    return join(DESK, file);
}

const args = process.argv.slice(2);
const dry = args.includes('--essai');
if (args.includes('--scenes')) {
    const { FPS, FRAMES, SCENES } = await import(`data:text/javascript,${encodeURIComponent(readFileSync(LIST, 'utf8'))}`);
    if (!SCENES.length || !FRAMES.length) stop('Il faut d’abord un film, puis ses scènes dans src/content/film.js.');
    const near = (second) => FRAMES.reduce((best, f, i) => (Math.abs(f / FPS - second) < Math.abs(FRAMES[best] / FPS - second) ? i : best), 0);
    const pictures = SCENES.flatMap(({ key, hold: [from, to], box }) => [from, (from + to) / 2, to].map((s) => ({ input: image(near(s)), text: `${key}  ${s.toFixed(2)} s`, box })));
    console.log(`À regarder : ${await sheet('scenes.jpg', pictures, 3, [300, 533])}`);
    process.exit(0);
}

const video = args.find((a) => !a.startsWith('--'));
if (!video || !existsSync(video)) stop('Donnez la vidéo : npm run film -- ma-video.mp4');
let stream;
try {
    stream = JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,avg_frame_rate', '-of', 'json', video])).streams[0];
} catch {
    stop('ffmpeg ne lit pas cette vidéo, ou il n’est pas installé.');
}
const [a, b] = stream.avg_frame_rate.split('/').map(Number);
const fps = Math.round((a / (b || 1)) * 1000) / 1000;

// How much each frame differs from the one before, on small grey pictures
const [w, h] = [72, 128];
const grey = run('ffmpeg', ['-v', 'error', '-i', video, '-map', '0:v:0', '-vf', `scale=${w}:${h}:flags=area,format=gray`, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-']);
const total = Math.floor(grey.length / (w * h)), last = total - 1;
const change = new Float64Array(total);
for (let f = 1; f < total; f++) {
    let sum = 0;
    for (let k = 0; k < w * h; k++) sum += Math.abs(grey[f * w * h + k] - grey[(f - 1) * w * h + k]);
    change[f] = sum / (w * h);
}
const seconds = total / fps;
console.log(`${stream.width} x ${stream.height}, ${fps} images par seconde, ${seconds.toFixed(1)} s.`);
if (Math.abs(stream.width / stream.height - 9 / 16) > 0.02) console.log('ATTENTION : la vidéo n’est pas verticale 9:16, ses bords seront coupés.');

// A cut is a frame that has nothing to do with its neighbours. Played backward by the finger, it is a jolt
const cuts = [];
for (let f = 2; f < last; f++) {
    const around = [...change.slice(Math.max(1, f - 6), f), ...change.slice(f + 1, f + 7)].sort((x, y) => x - y);
    if (change[f] > 9 && change[f] > 4 * around[around.length >> 1]) cuts.push((f / fps).toFixed(2));
}
console.log(cuts.length ? `ATTENTION : ${cuts.length} coupure(s), à ${cuts.join(' s, ')} s. Le film doit être un seul plan : il en faut un autre.` : 'Un seul plan, sans coupure.');

// The images: more of them where the picture moves, fewer where it rests. The first and the last one are always there
const count = Math.min(total, Math.round(Math.min(180, Math.max(120, seconds * 11))));
const moved = change.reduce((t, v) => t + v, 0) || 1;
const place = new Float64Array(total);
for (let f = 1; f < total; f++) place[f] = place[f - 1] + 0.55 / last + (0.45 * change[f]) / moved;
const chosen = new Set([0, last]);
for (let k = 1, f = 0; k < count - 1; k++) {
    while (f < last && place[f] < k / (count - 1)) f++;
    chosen.add(f);
}
while (chosen.size < count) { // two places fell on the same frame: the widest gaps receive one more
    const list = [...chosen].sort((x, y) => x - y);
    const gaps = list.slice(1).map((f, i) => [f - list[i] > 1 ? place[f] - place[list[i]] : 0, Math.round((f + list[i]) / 2)]);
    const [wide, middle] = gaps.reduce((best, gap) => (gap[0] > best[0] ? gap : best));
    if (!wide) break;
    chosen.add(middle);
}
const frames = [...chosen].sort((x, y) => x - y);

const work = mkdtempSync(join(tmpdir(), 'film-'));
try {
    run('ffmpeg', ['-v', 'error', '-i', video, '-map', '0:v:0', '-vf', `select='${frames.map((f) => `eq(n,${f})`).join('+')}'`, '-fps_mode', 'passthrough', '-q:v', '1', '-qmin', '1', join(work, '%04d.jpg')]);
    const pictures = readdirSync(work).sort().map((name) => join(work, name));
    if (pictures.length !== frames.length) stop('Des images de la vidéo sont illisibles. Exportez-la à nouveau en MP4.');

    // The colour of the set, on both sides of the first image, where the product still stands alone. On a computer the film
    // is on the right and melts into the page by its left side
    const { width, height } = await sharp(pictures[0]).metadata();
    const patch = { top: Math.floor(height * 0.08), width: Math.floor(width * 0.12), height: Math.floor(height * 0.3) };
    const [left, right] = await Promise.all([0, width - patch.width].map(async (x) => {
        const { channels } = await sharp(await sharp(pictures[0]).extract({ left: x, ...patch }).toBuffer()).stats();
        return `#${channels.slice(0, 3).map((c) => Math.round(c.mean).toString(16).padStart(2, '0')).join('')}`;
    }));
    console.log(`Fond de la première image : ${left} à gauche, ${right} à droite. COLORS.fond (src/content/brand.js) doit être proche de la gauche : le film s’y fond.`);

    const every = Math.max(0.5, Math.ceil(seconds / 40 / 0.25) * 0.25);
    const shown = Array.from({ length: Math.floor(last / fps / every) + 1 }, (_, i) => i * every).concat(last / fps)
        .map((s) => frames.reduce((best, f, i) => (Math.abs(f / fps - s) < Math.abs(frames[best] / fps - s) ? i : best), 0));
    console.log(`À regarder : ${await sheet('planche.jpg', [...new Set(shown)].map((i) => ({ input: pictures[i], text: `${(frames[i] / fps).toFixed(2)} s` })), 8)}`);
    if (dry) process.exit(0);

    mkdirSync(FILM, { recursive: true });
    readdirSync(FILM).filter((f) => /^(\d{3}\.webp|motion\.bin)$/.test(f)).forEach((f) => rmSync(join(FILM, f)));
    for (const quality of [78, 68, 58]) { // light enough for a phone on a mobile network
        const sizes = [];
        await each(pictures, async (file, i) => { sizes[i] = (await sharp(file).resize(WIDTH, HEIGHT, { fit: 'cover', withoutEnlargement: true }).webp({ quality, effort: 4 }).toFile(image(i))).size; });
        if (sizes.reduce((t, s) => t + s, 0) < 8e6) break;
    }

    // How things move from one image to the next: with it the film slides, without it the images only fade into each other
    try {
        const python = join(DESK, 'python', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
        if (!existsSync(python)) {
            console.log('Installation de ce qui mesure le mouvement (une seule fois)…');
            run(process.platform === 'win32' ? 'python' : 'python3', ['-m', 'venv', join(DESK, 'python')]);
            run(python, ['-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', 'numpy', 'opencv-python-headless']);
        }
        run(python, [join(SITE, 'scripts/motion.py')]);
        console.log('Mouvement mesuré.');
    } catch {
        console.log('Le mouvement n’a pas pu être mesuré (il faut Python 3) : le film marche, mais ses images se fondent au lieu de glisser.');
    }

    const files = readdirSync(FILM).filter((f) => /\.(webp|bin)$/.test(f)).sort();
    const hash = createHash('sha1');
    files.forEach((f) => hash.update(readFileSync(join(FILM, f))));
    writeFileSync(LIST, readFileSync(LIST, 'utf8')
        .replace(/export const FPS = [\d.]+;/, `export const FPS = ${fps};`)
        .replace(/export const FRAMES = \[[^\]]*\];/, `export const FRAMES = [${frames.join(', ')}];`)
        .replace(/export const VERSION = '[^']*';/, `export const VERSION = '${hash.digest('hex').slice(0, 8)}';`));
    console.log(`${frames.length} images, ${(files.reduce((t, f) => t + statSync(join(FILM, f)).size, 0) / 1e6).toFixed(1)} Mo.`);
    console.log('Reste à écrire les scènes dans src/content/film.js (secondes lues sur la planche), puis : npm run film -- --scenes');
} finally {
    rmSync(work, { recursive: true, force: true });
}
