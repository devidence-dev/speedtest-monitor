import type { ReactNode } from 'react';

export interface FieldErrorProps {
    id?: string;
    children: ReactNode;
    className?: string;
}

/** A span, because some errors sit inside another span. */
export function FieldError({ id, children, className }: Readonly<FieldErrorProps>) {
    const classes = ['block text-caption font-medium text-danger', className ?? ''].filter(Boolean).join(' ');
    return (
        <span id={id} role="alert" className={classes}>
            {children}
        </span>
    );
}
