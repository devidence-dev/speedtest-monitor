import type { CSSProperties, ReactNode } from 'react';

export interface ToggleChipProps {
    pressed: boolean;
    onToggle: () => void;
    disabled?: boolean;
    color?: string;
    variant?: 'default' | 'legend';
    icon?: ReactNode;
    children: ReactNode;
    className?: string;
}

export function ToggleChip({
    pressed,
    onToggle,
    disabled = false,
    color,
    variant = 'default',
    icon,
    children,
    className,
}: Readonly<ToggleChipProps>) {
    const classes = ['toggle-chip', variant === 'legend' ? 'toggle-chip-legend' : '', className ?? '']
        .filter(Boolean)
        .join(' ');
    const style = color ? ({ '--chip-color': color } as CSSProperties) : undefined;
    return (
        <button
            type="button"
            className={classes}
            style={style}
            aria-pressed={pressed}
            disabled={disabled}
            onClick={onToggle}
        >
            {icon}
            {children}
        </button>
    );
}
