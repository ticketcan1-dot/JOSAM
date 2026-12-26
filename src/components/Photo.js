import Image from 'next/image';

const FOLDER = '/storage/v1/object/public/josam/';

/** A photo of the menu, resized for each screen. One that comes from another website is shown as it is. */
export default function Photo({ src, alt = '', sizes = '100vw', priority = false, quality = 86, className, style, ...props }) {
    if (!src) return null;
    if (!src.startsWith('/') && !src.includes(FOLDER)) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={src} alt={alt} loading={priority ? 'eager' : 'lazy'} className={className} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', ...style }} {...props} />;
    }
    return <Image src={src} alt={alt} fill sizes={sizes} quality={quality} preload={priority} className={className} style={{ objectFit: 'cover', ...style }} {...props} />;
}
