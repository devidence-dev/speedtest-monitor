import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

export interface ButtonLinkProps {
    href?: string | null;
    children: ReactNode;
    className?: string;
}

export function ButtonLink({ href, children, className }: Readonly<ButtonLinkProps>) {
    const base = 'glass-control inline-grid min-h-9 place-items-center rounded-round px-4.5 text-label font-semibold';
    if (href) {
        const classes = [base, 'hover:bg-glass-control-hover', className ?? ''].filter(Boolean).join(' ');
        return (
            <Link href={href} className={classes}>
                {children}
            </Link>
        );
    }
    const disabled = [base, 'opacity-45', className ?? ''].filter(Boolean).join(' ');
    return (
        <span aria-disabled="true" className={disabled}>
            {children}
        </span>
    );
}
