import type { ReactNode } from 'react';

export interface GlassBarProps {
    children: ReactNode;
    className?: string;
}

export function GlassBar({ children, className }: Readonly<GlassBarProps>) {
    const classes = ['glass glass-bar sticky top-3 flex items-center gap-3', className ?? ''].filter(Boolean).join(' ');
    return (
        <header className={classes} style={{ zIndex: 'var(--layer-bar)' }}>
            {children}
        </header>
    );
}
