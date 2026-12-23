import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    tone?: 'default' | 'danger';
    children: ReactNode;
}

export function Button({ type = 'button', tone = 'default', className, children, ...props }: Readonly<ButtonProps>) {
    const surface =
        tone === 'danger'
            ? 'border-danger bg-glass-danger text-danger hover:opacity-90'
            : 'hover:bg-glass-control-hover';
    const classes = [
        'glass-control inline-grid min-h-9 place-items-center rounded-round px-4.5 text-label font-semibold disabled:cursor-not-allowed disabled:opacity-45',
        surface,
        className ?? '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <button type={type} className={classes} {...props}>
            {children}
        </button>
    );
}
