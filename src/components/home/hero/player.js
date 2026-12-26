import { COLORS } from '@/content/brand';
import { FPS, FRAMES, MOTION, filmFile } from '@/content/film';
import Film from './film';
import { FRAGMENT, VERTEX } from './shader';
import { SCENES, imageAt, mix, openAt, sceneOf, smooth, timeAt } from './timeline';

const TALL = 16 / 9;
const PAIRS = FRAMES.length - 1;
const END = FRAMES.at(-1) / FPS;
const BREATH = [0.4, 7]; // while nobody scrolls, the first 0.4 second goes and comes back, once every 7 seconds

const PULL = 7.5; // how firmly the film follows the scroll

/** "#04241c" -> [0.016, 0.141, 0.11] */
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const css = (color) => `rgb(${color.map((v) => Math.round(v * 255)).join(' ')})`;
/** The colours of the room for each scene: near the product, and far from it. */
const ROOMS = SCENES.map(({ room = [COLORS.fond, COLORS.nuit] }) => room.map(rgb));

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** From one place of the picture to another: the size grows evenly, as when a camera comes closer. `hold`: the part that moves straight (0 centre, 0.5 right side). */
const travel = (a, b, t, hold) => {
    if (a === b || t <= 0) return a;
    const width = a.width * (b.width / a.width) ** t;
    return { x: mix(a.x + a.width * hold, b.x + b.width * hold, t) - width * hold, y: mix(a.y, b.y, t), width };
};

/**
 * The film on the stage, drawn by the graphics chip. `poster` is the first picture, already in the page: the film starts
 * exactly on it. `captions` is the list of the captions, one per scene: on phones the products stand above them.
 */
export default class Player {
    constructor(canvas, { poster, logo, captions, coarse, simple, onFail, onReady, onMove }) {
        this.canvas = canvas;
        this.poster = poster;
        this.logo = logo;
        this.captions = captions;
        this.onReady = onReady;
        this.onMove = onMove;
        this.flat = simple ? canvas.getContext('2d', { alpha: false }) : null; // phones without WebGL: the same film, drawn simply
        this.gl = simple ? null : canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
        if (!this.gl && !this.flat) throw new Error('WebGL2');
        this.progress = 0; // where the scroll is
        this.shown = 0; // where the picture is (it follows, smoothly)
        this.speed = 0;
        this.rests = 0; // 1 while nobody scrolls, at the top of the page
        this.clocked = 0;
        this.tilt = [0, 0];
        this.tiltTarget = [0, 0];
        this.slow = false;
        this.samples = 0;
        this.pulse = 16; // milliseconds between two images
        this.setup();
        this.onLost = (e) => {
            e.preventDefault();
            this.lost = true;
            this.despair = setTimeout(() => onFail?.(), 2500); // the graphics chip does not come back
        };
        this.onRestored = () => { clearTimeout(this.despair); this.lost = false; this.reach = null; this.setup(); this.sendMoves(); };
        canvas.addEventListener('webglcontextlost', this.onLost);
        canvas.addEventListener('webglcontextrestored', this.onRestored);
        this.film = new Film({ coarse });
        this.loadMoves();
        this.resize();
    }

    setup() {
        const { gl } = this;
        if (this.flat) return;
        const program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'shader');
        gl.useProgram(program);
        this.at = Object.fromEntries(['a', 'b', 'motion', 'fond', 'nuit', 'size', 'box', 'blend', 'ease'].map((n) => [n, gl.getUniformLocation(program, n)]));
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const corner = gl.getAttribLocation(program, 'corner');
        gl.enableVertexAttribArray(corner);
        gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
        gl.uniform1i(this.at.a, 0);
        gl.uniform1i(this.at.b, 1);
        gl.uniform1i(this.at.motion, 2);
        this.slots = Array.from({ length: 6 }, () => ({ texture: this.newTexture(gl.TEXTURE_2D, [...ROOMS[0][0].map((v) => v * 255), 255]), index: -1, used: 0 }));
        this.motion = this.newTexture(gl.TEXTURE_2D_ARRAY);
        this.clock = 0;
        this.reach = null;
        this.drawn = '';
    }

    newTexture(kind, pixel) {
        const { gl } = this;
        const texture = gl.createTexture();
        gl.bindTexture(kind, texture);
        for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(kind, axis, gl.CLAMP_TO_EDGE);
        gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        if (pixel) gl.texImage2D(kind, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(pixel));
        else gl.texImage3D(kind, 0, gl.RG8_SNORM, 1, 1, 1, 0, gl.RG, gl.BYTE, new Int8Array(4));
        return texture;
    }

    fill(texture, bitmap) {
        const { gl } = this;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }

    /** The movement between the images. The film works without it, a little less smoothly. */
    async loadMoves() {
        try {
            const response = await fetch(filmFile('motion.bin'), { signal: this.film.abort.signal });
            if (response.ok) this.moves = await response.arrayBuffer();
        } catch { /* the images only fade */ }
        this.sendMoves();
    }

    sendMoves() {
        const { gl } = this, [columns, rows] = MOTION;
        if (this.flat || this.lost || this.film.abort.signal.aborted) return;
        if (this.moves?.byteLength === PAIRS * (4 + columns * rows * 2) && !this.reach && PAIRS <= gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS)) {
            gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.motion);
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
            gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RG8_SNORM, columns, rows, PAIRS, 0, gl.RG, gl.BYTE, new Int8Array(this.moves, PAIRS * 4));
            this.reach = new Float32Array(this.moves, 0, PAIRS);
        }
        this.drawn = '';
    }

    resize() {
        const { clientWidth: w, clientHeight: h } = this.canvas;
        if (!w || !h) return;
        this.w = w;
        this.h = h;
        this.wide = w / h >= 0.9;
        this.ratio = Math.min(window.devicePixelRatio || 1, this.slow ? 1.25 : 2, Math.sqrt(4e6 / (w * h)));
        this.canvas.width = Math.round(w * this.ratio);
        this.canvas.height = Math.round(h * this.ratio);
        this.cover = { x: w / 2, y: h / 2, width: Math.max(w * (this.wide ? 1.04 : 1), h / TALL) };
        const stage = this.canvas.getBoundingClientRect(), box = this.poster.getBoundingClientRect();
        this.rest = { x: box.left - stage.left + box.width / 2, y: box.top - stage.top + box.height / 2, width: box.width };
        const high = parseFloat(getComputedStyle(this.canvas.parentElement).paddingTop) + this.logo.offsetHeight * 0.48 + 15; // under the small logo
        // A collection without a caption (hidden or renamed in the admin) must never stop the film
        const caption = (key) => [...this.captions.children].find((el) => el.dataset.key === key) || this.captions.children[0];
        const low = (key) => (caption(key) ? caption(key).getBoundingClientRect().top - stage.top : h * 0.72);
        this.places = SCENES.map(({ key, box: product }) => (this.wide ? this.beside(product) : this.above(product, high, low(key))));
        this.drawn = '';
    }

    /** Wide screens: beside the text, the whole product at the middle of the height. The same rule as `.poster` in Hero.module.css. */
    beside([, top, , bottom]) {
        const { w, h } = this, width = Math.max(h / TALL, Math.min(w * 0.54, h * 1.02, (h * 0.92) / ((bottom - top) * TALL))), tall = width * TALL;
        return { x: w - width * 0.46, y: clamp(h / 2 - ((top + bottom) / 2 - 0.5) * tall, h - tall / 2, tall / 2), width };
    }

    /** Phones: the whole product between the small logo and its caption. */
    above([left, top, right, bottom], high, low) {
        const { w, cover } = this;
        const width = clamp(Math.min((low - high) / ((bottom - top) * TALL), (w * 0.94) / (right - left)), w, cover.width), tall = width * TALL;
        return {
            x: clamp(w / 2 - ((left + right) / 2 - 0.5) * width, w - width / 2, width / 2),
            y: Math.max((high + low) / 2 - ((top + bottom) / 2 - 0.5) * tall, high - (top - 0.5) * tall),
            width,
        };
    }

    setProgress(progress) { this.progress = clamp(progress); }
    setTilt(x, y) { this.tiltTarget = [clamp(x, -1, 1), clamp(y, -1, 1)]; }

    start() {
        if (this.running) return;
        this.running = true;
        this.time = performance.now();
        const loop = (now) => {
            if (!this.running) return;
            this.request = requestAnimationFrame(loop);
            this.frame(now);
        };
        this.request = requestAnimationFrame(loop);
    }

    stop() {
        this.running = false;
        cancelAnimationFrame(this.request);
    }

    /** Where the picture stands at a second of the film: on its place in the page, beside the text, or all over the screen. */
    place(time, open) {
        const { rest, cover, places } = this, hold = this.wide ? 0.5 : 0;
        if (!places.length) return travel(rest, cover, smooth(time), hold);
        const at = sceneOf(time), i = Math.floor(at), here = places[i];
        const scene = i ? here : travel(rest, here, smooth(time / Math.max(0.5, SCENES[0].hold[1] * 0.8)), hold);
        return travel(travel(scene, places[i + 1] || scene, smooth(at - i), hold), cover, open, hold);
    }

    frame(now) {
        const dt = clamp((now - this.time) / 1000, 0, 0.1);
        this.watchSpeed(now - this.time);
        this.time = now;
        if (this.lost || !this.w) return;

        this.follow(dt);
        this.tilt = this.tilt.map((v, i) => v + (this.tiltTarget[i] - v) * (1 - Math.exp(-dt * 4)));

        // At the top of the page, the film breathes while nobody scrolls
        const resting = this.progress < 0.0005;
        this.rests += ((resting ? 1 : 0) - this.rests) * (1 - Math.exp(-dt * (resting ? 0.8 : 3)));
        if (this.rests < 0.002 && !resting) this.rests = this.clocked = 0;
        else this.clocked += dt;
        const breath = this.rests * BREATH[0] * (0.5 - Math.cos((this.clocked / BREATH[1]) * Math.PI * 2) / 2);
        const second = timeAt(this.shown), time = Math.min(END, second + breath);

        // When the finger stops, the film settles on one exact image: always sharp at rest
        const wanted = imageAt(time), moving = this.rests || Math.abs(this.progress - this.shown) > 0.00004;
        this.settle = clamp((this.settle ?? 1) + (moving ? -dt * 8 : dt * 3));
        const [a, b, m] = this.film.at(mix(wanted, Math.round(wanted), smooth(this.settle)));
        if (a < 0) return; // the picture of the page stays until the film arrives

        const open = openAt(second), place = this.place(second, open), free = this.wide ? 1 - open : 0;
        const at = sceneOf(time), here = ROOMS[Math.floor(at)], next = ROOMS[Math.ceil(at)];
        const [fond, nuit] = here.map((color, k) => color.map((v, c) => mix(v, next[k][c], smooth(at % 1))));
        const tall = place.width * TALL, outside = Math.max(this.h - place.y - tall / 2, place.y - tall / 2); // the picture stops before the edge of the screen
        this.draw(a, b, {
            fond,
            nuit,
            size: [this.canvas.width, this.canvas.height],
            box: [place.x + this.tilt[0] * free * 9, place.y + this.tilt[1] * free * 6, place.width].map((v) => v * this.ratio),
            blend: [m, a, b === a + 1 && this.reach ? this.reach[a] : 0],
            ease: [0.3 * clamp(free * 6), clamp(outside / place.width, 0, 0.08), 0.4 * clamp(1.9 - (place.width * this.ratio) / 1500, 0.3, 1)],
        });
        if (!this.announced) {
            this.announced = true;
            this.onReady?.();
        }
    }

    /** The film follows the scroll like a camera on rails: it starts and stops gently, and never races, even after a big swipe. */
    follow(dt) {
        const before = this.shown;
        for (let left = dt; left > 0; left -= 1 / 120) {
            const step = Math.min(left, 1 / 120), way = this.progress - this.shown, top = 0.42 + 0.8 * Math.max(0, Math.abs(way) - 0.4);
            this.speed = clamp(this.speed + (way * PULL * PULL - this.speed * 2 * PULL) * step, -top, top);
            this.shown = clamp(this.shown + this.speed * step);
        }
        if (Math.abs(this.progress - this.shown) < 0.0001 && Math.abs(this.speed) < 0.002) {
            this.shown = this.progress;
            this.speed = 0;
        }
        if (this.shown !== before) this.onMove?.(this.shown);
    }

    texture(i) {
        let slot = this.slots.find((s) => s.index === i);
        if (!slot) {
            slot = this.slots.reduce((x, y) => (y.used < x.used ? y : x));
            slot.index = i;
            this.fill(slot.texture, this.film.bitmaps.get(i));
        }
        slot.used = ++this.clock;
        return slot.texture;
    }

    draw(a, b, values) {
        const { gl, at } = this;
        const wanted = a + ' ' + b + ' ' + Object.values(values).flat().map((v) => v.toFixed(5));
        if (wanted === this.drawn) return; // nothing moved: the battery rests
        this.drawn = wanted;
        if (this.flat) return this.paint(a, b, values);
        [this.texture(a), this.texture(b)].forEach((texture, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture); });
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.motion);
        gl.activeTexture(gl.TEXTURE0);
        for (const [name, v] of Object.entries(values)) gl[`uniform${v.length}f`](at[name], ...v);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /** Without WebGL: the two images fade into each other, and the edges of the picture melt into the room. */
    paint(a, b, { fond, nuit, size: [w, h], box: [x, y, width], blend: [m], ease: [left] }) {
        const { flat } = this, tall = width * TALL, top = y - tall / 2, start = x - width / 2;
        const room = flat.createRadialGradient(w * (w > h ? 0.66 : 0.5), h * 0.42, 0, w * (w > h ? 0.66 : 0.5), h * 0.42, h * 1.15);
        room.addColorStop(0, css(fond));
        room.addColorStop(1, css(nuit));
        flat.globalAlpha = 1;
        flat.fillStyle = room;
        flat.fillRect(0, 0, w, h);
        const film = this.film.bitmaps;
        if (film.has(a)) flat.drawImage(film.get(a), start, top, width, tall);
        flat.globalAlpha = m;
        if (m > 0 && film.has(b)) flat.drawImage(film.get(b), start, top, width, tall);
        const melt = (x0, y0, x1, y1, area) => {
            const fade = flat.createLinearGradient(x0, y0, x1, y1);
            fade.addColorStop(0, css(nuit));
            fade.addColorStop(1, `rgb(${nuit.map((v) => Math.round(v * 255)).join(' ')} / 0)`);
            flat.fillStyle = fade;
            flat.fillRect(...area);
        };
        flat.globalAlpha = 1;
        const edge = tall * 0.14;
        if (top > 0) melt(0, top, 0, top + edge, [0, top - 1, w, edge]);
        if (top + tall < h) melt(0, top + tall, 0, top + tall - edge, [0, top + tall - edge, w, edge + 1]);
        flat.globalAlpha = clamp(left / 0.3);
        if (left > 0) melt(start, 0, start + width * 0.4, 0, [start - 1, 0, width * 0.4, h]);
    }

    /**
     * Modest phones: a slightly softer picture rather than a jerky one, but only if it really helps.
     * (A phone that saves its battery always shows 30 images per second: there, the picture stays sharp.)
     */
    watchSpeed(ms) {
        if (this.judged || !this.announced || ms > 200) return;
        this.pulse = mix(this.pulse, ms, 0.04);
        if (++this.samples < 80 || (!this.slow && this.pulse < 27)) return;
        this.judged = this.slow;
        this.slow = !this.slow || this.pulse < 27;
        this.samples = 0;
        this.pulse = 16;
        this.resize();
    }

    dispose() {
        this.stop();
        clearTimeout(this.despair);
        this.film.dispose();
        this.canvas.removeEventListener('webglcontextlost', this.onLost);
        this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
        if (this.gl) for (const texture of [this.motion, ...this.slots.map((s) => s.texture)]) this.gl.deleteTexture(texture);
    }
}
