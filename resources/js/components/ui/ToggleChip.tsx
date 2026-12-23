import type { ReactNode } from 'react';

export interface ToggleChipProps {
    pressed: boolean;
    onToggle: () => void;
    disabled?: boolean;
    icon?: ReactNode;
    children: ReactNode;
    className?: string;
}

export function ToggleChip({
    pressed,
    onToggle,
    disabled = false,
    icon,
    children,
    className,
}: Readonly<ToggleChipProps>) {
    const classes = ['toggle-chip glass-control', className ?? ''].filter(Boolean).join(' ');
    return (
        <button type="button" className={classes} aria-pressed={pressed} disabled={disabled} onClick={onToggle}>
            {icon}
            {children}
        </button>
    );
}
