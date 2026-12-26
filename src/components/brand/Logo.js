import { FLOWER, FLOWER_BOX, LOGO_HEIGHT, LOGO_WIDTH, NAME, NAME_BOX, PETAL, SUBTITLE } from '@/content/logo';

const Shape = ({ box, title, children, ...props }) => (
    <svg viewBox={box.join(' ')} fill="currentColor" fillRule="evenodd" role={title ? 'img' : undefined} aria-label={title || undefined} aria-hidden={title ? undefined : true} {...props}>{children}</svg>
);

/** The name alone, for small places. `className` gives its size, `color` its colour. */
export default function Logo({ title = 'JOSAM', ...props }) {
    return <Shape box={NAME_BOX} title={title} {...props}><path d={NAME} /></Shape>;
}

/** The whole logo: the flower, the name and the line under it. */
export function FullLogo({ title = 'JOSAM', ...props }) {
    return <Shape box={[0, 0, LOGO_WIDTH, LOGO_HEIGHT]} title={title} {...props}><path d={FLOWER} /><path d={NAME} /><path d={SUBTITLE} /></Shape>;
}

/** The flower alone: the home button. */
export const Flower = (props) => <Shape box={FLOWER_BOX} {...props}><path d={FLOWER} /></Shape>;

/** One petal: loaders, steps, small marks. */
export const Petal = (props) => <Shape box={[0, 0, 62, 66]} {...props}><path d={PETAL} /></Shape>;
