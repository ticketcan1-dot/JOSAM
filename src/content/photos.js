/** Widths of the light versions of the photos of /public/produits, made by `npm run photos`. */
export const READY = [240, 540, 960];

/** The address of a photo of the site at one of these widths. */
export const readyPhoto = (src, width) => src.replace('/produits/', `/produits/${width}/`);
export const isReady = (src) => /^\/produits\/[^/]+\.webp$/.test(src);
