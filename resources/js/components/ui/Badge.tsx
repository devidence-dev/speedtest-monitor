import type { ReactNode } from 'react';

export interface BadgeProps {
    tone?: 'default' | 'danger';
    children: ReactNode;
    className?: string;
}

export function Badge({ tone = 'default', children, className }: Readonly<BadgeProps>) {
    const surface = tone === 'danger' ? 'bg-glass-danger text-danger' : 'bg-glass-control text-ink';
    const classes = [
        'inline-flex items-center gap-1 rounded-round px-2.5 py-0.5 text-caption font-semibold',
        surface,
        className ?? '',
    ]
        .filter(Boolean)
        .join(' ');
    return <span className={classes}>{children}</span>;
}
