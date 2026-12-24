import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    tone?: 'default' | 'primary' | 'danger' | 'danger-quiet' | 'contrast';
    children: ReactNode;
}

const TONE_CLASS: Record<NonNullable<ButtonProps['tone']>, string> = {
    default: 'btn-plain',
    primary: 'btn-primary',
    danger: 'btn-danger',
    'danger-quiet': 'btn-danger-quiet',
    contrast: 'btn-contrast',
};

export function Button({ type = 'button', tone = 'default', className, children, ...props }: Readonly<ButtonProps>) {
    const classes = ['btn-glass inline-flex items-center justify-center gap-2', TONE_CLASS[tone], className ?? '']
        .filter(Boolean)
        .join(' ');

    return (
        <button type={type} className={classes} {...props}>
            {children}
        </button>
    );
}
