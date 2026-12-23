import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    children: ReactNode;
}

export function Button({ type = 'button', className, children, ...props }: ButtonProps) {
    const classes = [
        'glass-control inline-grid min-h-9 place-items-center rounded-round px-4.5 text-label font-semibold hover:bg-glass-control-hover disabled:opacity-45',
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
