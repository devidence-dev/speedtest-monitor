import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

export interface ButtonLinkProps {
    href?: string | null;
    /** Renders a plain anchor, for a full page load (such as a redirect to another server). */
    external?: boolean;
    children: ReactNode;
    className?: string;
}

export function ButtonLink({ href, external = false, children, className }: Readonly<ButtonLinkProps>) {
    const base = 'btn-glass btn-plain inline-flex items-center justify-center gap-2';
    if (href) {
        const classes = [base, className ?? ''].filter(Boolean).join(' ');
        if (external) {
            return (
                <a href={href} className={classes}>
                    {children}
                </a>
            );
        }
        return (
            <Link href={href} className={classes}>
                {children}
            </Link>
        );
    }
    const disabled = [base, 'pointer-events-none', className ?? ''].filter(Boolean).join(' ');
    return (
        <span aria-disabled="true" className={disabled}>
            {children}
        </span>
    );
}
