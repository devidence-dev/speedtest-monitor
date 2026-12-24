import type { ReactNode } from 'react';

export interface BadgeProps {
    tone?: 'default' | 'danger' | 'success' | 'well';
    children: ReactNode;
    className?: string;
    title?: string;
}

const TONE_CLASS: Record<NonNullable<BadgeProps['tone']>, string> = {
    default: 'bg-glass-control text-ink',
    well: 'bg-glass-well text-ink',
    danger: 'bg-glass-danger text-danger',
    success: 'bg-glass-success text-success',
};

export function Badge({ tone = 'default', children, className, title }: Readonly<BadgeProps>) {
    const classes = [
        'inline-flex items-center gap-1.5 rounded-round px-2.5 py-0.5 text-caption font-semibold whitespace-nowrap',
        TONE_CLASS[tone],
        className ?? '',
    ]
        .filter(Boolean)
        .join(' ');
    return (
        <span className={classes} title={title}>
            {children}
        </span>
    );
}
