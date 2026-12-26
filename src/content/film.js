// The home film, moved by the customer's finger. `npm run film -- video.mp4` fills /public/film and writes FPS, FRAMES
// and VERSION here. The scenes are written by hand, in seconds of the video.
export const FPS = 24;

// For each image of /public/film (000.webp, 001.webp…), its frame number in the original video.
export const FRAMES = [0, 4, 7, 11, 14, 16, 19, 22, 24, 27, 29, 31, 33, 35, 37, 39, 41, 43, 45, 47, 48, 50, 52, 54, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 79, 81, 84, 86, 89, 91, 94, 97, 101, 103, 105, 107, 108, 110, 111, 112, 114, 116, 119, 122, 126, 129, 133, 137, 140, 143, 146, 149, 151, 154, 156, 158, 160, 162, 164, 165, 167, 169, 170, 172, 173, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187, 188, 190, 192, 193, 195, 196, 197, 198, 199, 200, 202, 203, 205, 207, 208, 210, 212, 215, 217, 220, 223, 227, 230, 233, 236, 238, 241, 243, 245, 247, 249, 250, 252, 254, 255, 257, 258, 260, 261, 263, 264, 267, 269, 272, 274, 277, 279, 281, 283, 285, 287, 289, 291, 293, 295, 296, 299, 301, 303, 305, 307, 309, 311, 313, 315, 317, 320, 323, 326, 329, 332, 335, 339, 342, 346, 349, 353, 357, 360, 364, 368, 372, 376, 380, 383];

// Changes with the film: phones keep these files for a year.
export const VERSION = '31b927bc';
export const filmFile = (name) => `/film/${name}?v=${VERSION}`;
export const filmImage = (index) => filmFile(`${String(index).padStart(3, '0')}.webp`);

// Columns and rows of motion.bin, for each pair of images: how things move from one image to the next.
export const MOTION = [12, 21];

/**
 * The scenes, in the order of the film.
 *   key    never changes: the admin remembers the product chosen for each scene with it
 *   dish   the product shown, unless another one is chosen in the admin (« Page d'accueil »); its collection gives the title
 *   line   the short sentence under the title
 *   hold   from which second to which second the product is well visible: its caption is on screen
 *   room   the colours around the picture, when they are not those of content/brand.js
 *   box    the product in the picture (left, top, right, bottom, 0 to 1): never cut, never under the caption
 */
export const SCENES = [
    { key: 'pizza', label: 'Pizzas', line: 'Cuites au feu de bois', dish: 'Pizza crevettes et courgettes', hold: [0, 1], box: [0.03, 0.34, 0.97, 0.79], room: ['#130b06', '#050302'] },
    { key: 'burger', label: 'Burgers', line: 'La sauce fromage qui coule', dish: 'Burger sauce fromage', hold: [4.96, 6.05], box: [0.02, 0.31, 0.98, 0.78] },
    { key: 'pates', label: 'Pâtes et risotto', line: 'Crémeuses et généreuses', dish: 'Tagliatelles au saumon', hold: [8.95, 9.75], box: [0.01, 0.29, 0.99, 0.8] },
    { key: 'boisson', label: 'Boissons', line: 'Fraîches et maison', dish: 'Mojito citron menthe', hold: [14.6, 16], box: [0.22, 0.2, 0.78, 0.86] },
];

/** The pace comes from the scenes. To set it by hand: [[scroll, second], …]. */
export const PACE = null;
