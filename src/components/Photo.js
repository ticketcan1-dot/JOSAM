import Image from 'next/image';
import { isReady, READY, readyPhoto } from '@/content/photos';

const FOLDER = '/storage/v1/object/public/josam/';
const COVER = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' };

/**
 * A photo of the menu, resized for each screen. The photos of the site have their light versions ready (see content/photos.js),
 * those sent from the admin are resized when first asked for, and one that comes from another website is shown as it is.
 */
export default function Photo({ src, alt = '', sizes = '100vw', priority = false, className, style, ...props }) {
    if (!src) return null;
    const ready = isReady(src);
    if (ready || (!src.startsWith('/') && !src.includes(FOLDER))) {
        const versions = ready && { src: readyPhoto(src, 540), srcSet: READY.map((w) => `${readyPhoto(src, w)} ${w}w`).join(', '), sizes };
        // eslint-disable-next-line @next/next/no-img-element
        return <img loading={priority ? 'eager' : 'lazy'} decoding="async" fetchPriority={priority ? 'high' : undefined} src={src} {...versions} alt={alt} className={className} style={{ ...COVER, ...style }} {...props} />;
    }
    return <Image src={src} alt={alt} fill sizes={sizes} preload={priority} className={className} style={{ objectFit: 'cover', ...style }} {...props} />;
}
