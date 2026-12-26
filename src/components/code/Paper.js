import styles from './Paper.module.css';

/** Sand paper with stamped edges: the customer's ticket. */
export default function Paper({ as: Tag = 'div', className = '', children, ...props }) {
    return (
        <Tag className={`${styles.shadow} ${className}`} {...props}>
            <div className={styles.paper}>{children}</div>
        </Tag>
    );
}

export const Tear = () => <div className={styles.tear} aria-hidden="true" />;
