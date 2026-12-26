import styles from './Title.module.css';

/** A title in the letters of the logo: capitals, then a softer line. */
export default function Title({ as: Tag = 'h2', first, second, size = 'l', className = '' }) {
    return (
        <Tag className={`${styles.title} ${styles[size]} ${className}`}>
            <span className={styles.first}>{first}</span>
            {second && <> <span className={styles.second}>{second}</span></>}
        </Tag>
    );
}
