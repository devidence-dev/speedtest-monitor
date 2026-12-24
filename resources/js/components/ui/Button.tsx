import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    tone?: 'default' | 'primary' | 'danger';
    children: ReactNode;
}

const TONE_CLASS: Record<NonNullable<ButtonProps['tone']>, string> = {
    default: 'glass-control hover:bg-glass-control-hover',
    primary: 'border-transparent bg-accent text-on-accent shadow-thumb hover:opacity-90',
    danger: 'border-danger bg-glass-danger text-danger hover:opacity-90',
};

export function Button({ type = 'button', tone = 'default', className, children, ...props }: Readonly<ButtonProps>) {
    const classes = [
        'inline-grid min-h-9 place-items-center rounded-round border px-4.5 text-label font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-45',
        TONE_CLASS[tone],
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
