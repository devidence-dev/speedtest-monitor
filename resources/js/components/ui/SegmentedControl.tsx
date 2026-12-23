import { Link } from '@inertiajs/react';
import type { CSSProperties } from 'react';

export interface SegmentedItem {
    href: string;
    label: string;
    current: boolean;
}

export interface SegmentedControlProps {
    label: string;
    items: readonly SegmentedItem[];
    /** Following a link keeps the scroll position and the state of the page. */
    keepsPlace?: boolean;
    className?: string;
}

export function SegmentedControl({ label, items, keepsPlace = false, className }: Readonly<SegmentedControlProps>) {
    const activeIndex = items.findIndex((item) => item.current);
    const style = {
        '--count': items.length,
        '--index': Math.max(activeIndex, 0),
    } as CSSProperties;
    const classes = ['segmented glass-control', className ?? ''].filter(Boolean).join(' ');

    return (
        <nav aria-label={label} className={classes} style={style} data-has-current={activeIndex >= 0}>
            {items.map((item) => (
                <Link
                    key={item.href}
                    href={item.href}
                    aria-current={item.current ? 'page' : undefined}
                    preserveScroll={keepsPlace}
                    preserveState={keepsPlace}
                >
                    {item.label}
                </Link>
            ))}
        </nav>
    );
}
