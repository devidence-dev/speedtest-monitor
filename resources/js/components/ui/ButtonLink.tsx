import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

export interface ButtonLinkProps {
    href?: string | null;
    /** Renders a plain anchor, for a full page load (such as a redirect to another server). */
    external?: boolean;
    tone?: 'default' | 'primary';
    children: ReactNode;
    className?: string;
}

const TONE_CLASS: Record<NonNullable<ButtonLinkProps['tone']>, string> = {
    default: 'btn-plain',
    primary: 'btn-primary',
};

export function ButtonLink({
    href,
    external = false,
    tone = 'default',
    children,
    className,
}: Readonly<ButtonLinkProps>) {
    const base = ['btn-glass inline-flex items-center justify-center gap-2', TONE_CLASS[tone]].join(' ');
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
