import { Link } from '@inertiajs/react';
import type { CSSProperties } from 'react';

export interface SegmentedLinkItem {
    href: string;
    label: string;
    current: boolean;
}

export interface SegmentedButtonItem<T extends string = string> {
    value: T;
    label: string;
    current: boolean;
}

interface SegmentedLinkProps {
    label: string;
    items: readonly SegmentedLinkItem[];
    /** Following a link keeps the scroll position and the state of the page. */
    keepsPlace?: boolean;
    onSelect?: never;
    className?: string;
}

interface SegmentedButtonProps<T extends string = string> {
    label: string;
    items: readonly SegmentedButtonItem<T>[];
    onSelect: (value: T) => void;
    keepsPlace?: never;
    className?: string;
}

export type SegmentedControlProps<T extends string = string> = SegmentedLinkProps | SegmentedButtonProps<T>;

export function SegmentedControl<T extends string = string>({
    label,
    items,
    keepsPlace = false,
    onSelect,
    className,
}: Readonly<SegmentedControlProps<T>>) {
    const activeIndex = items.findIndex((item) => item.current);
    const style = {
        '--count': items.length,
        '--index': Math.max(0, activeIndex),
    } as CSSProperties;
    const classes = ['segmented glass-control', className ?? ''].filter(Boolean).join(' ');

    if (onSelect) {
        return (
            <fieldset aria-label={label} className={classes} style={style} data-has-current={activeIndex >= 0}>
                {(items as readonly SegmentedButtonItem<T>[]).map((item) => (
                    <button
                        key={item.value}
                        type="button"
                        aria-pressed={item.current}
                        onClick={() => onSelect(item.value)}
                    >
                        {item.label}
                    </button>
                ))}
            </fieldset>
        );
    }

    return (
        <nav aria-label={label} className={classes} style={style} data-has-current={activeIndex >= 0}>
            {(items as readonly SegmentedLinkItem[]).map((item) => (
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
