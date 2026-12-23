import type { ReactNode } from 'react';

export interface ToggleChipProps {
    pressed: boolean;
    onToggle: () => void;
    icon?: ReactNode;
    children: ReactNode;
    className?: string;
}

export function ToggleChip({ pressed, onToggle, icon, children, className }: ToggleChipProps) {
    const classes = ['toggle-chip glass-control', className ?? ''].filter(Boolean).join(' ');
    return (
        <button type="button" className={classes} aria-pressed={pressed} onClick={onToggle}>
            {icon}
            {children}
        </button>
    );
}
