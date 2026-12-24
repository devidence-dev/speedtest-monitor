import { Link } from '@inertiajs/react';
import type { CSSProperties, ReactNode } from 'react';

export interface SegmentedLinkItem {
    href: string;
    label: string;
    current: boolean;
    icon?: ReactNode;
}

export interface SegmentedButtonItem<T extends string = string> {
    value: T;
    label: string;
    current: boolean;
    icon?: ReactNode;
}

interface SegmentedLinkProps {
    label: string;
    items: readonly SegmentedLinkItem[];
    /** Following a link keeps the scroll position and the state of the page. */
    keepsPlace?: boolean;
    bare?: boolean;
    onSelect?: never;
    iconOnly?: never;
    className?: string;
}

interface SegmentedButtonProps<T extends string = string> {
    label: string;
    items: readonly SegmentedButtonItem<T>[];
    onSelect: (value: T) => void;
    keepsPlace?: never;
    /** Shows only the icon; the label becomes the accessible name and the tooltip. */
    iconOnly?: boolean;
    bare?: boolean;
    className?: string;
}

export type SegmentedControlProps<T extends string = string> = SegmentedLinkProps | SegmentedButtonProps<T>;

export function SegmentedControl<T extends string = string>({
    label,
    items,
    keepsPlace = false,
    bare = false,
    onSelect,
    iconOnly = false,
    className,
}: Readonly<SegmentedControlProps<T>>) {
    const activeIndex = items.findIndex((item) => item.current);
    const style = {
        '--count': items.length,
        '--index': Math.max(0, activeIndex),
    } as CSSProperties;
    const classes = [
        'segmented',
        iconOnly ? 'segmented-icons' : '',
        bare ? 'segmented-bare' : 'glass-control',
        className ?? '',
    ]
        .filter(Boolean)
        .join(' ');

    if (onSelect) {
        return (
            <fieldset aria-label={label} className={classes} style={style} data-has-current={activeIndex >= 0}>
                {(items as readonly SegmentedButtonItem<T>[]).map((item) => (
                    <button
                        key={item.value}
                        type="button"
                        aria-pressed={item.current}
                        aria-label={iconOnly ? item.label : undefined}
                        title={iconOnly ? item.label : undefined}
                        onClick={() => onSelect(item.value)}
                    >
                        {item.icon}
                        {iconOnly ? null : item.label}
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
                    {item.icon}
                    {item.label}
                </Link>
            ))}
        </nav>
    );
}
