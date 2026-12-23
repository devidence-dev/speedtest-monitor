import type { ReactNode } from 'react';

export interface GlassPanelProps {
    children: ReactNode;
    className?: string;
    tone?: 'default' | 'danger';
}

export function GlassPanel({ children, className, tone = 'default' }: Readonly<GlassPanelProps>) {
    const classes = ['glass glass-panel', tone === 'danger' ? 'glass-panel-danger' : '', className ?? '']
        .filter(Boolean)
        .join(' ');
    return <div className={classes}>{children}</div>;
}
