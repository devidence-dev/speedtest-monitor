import { type ReactNode, useId } from 'react';
import { FieldError } from './FieldError';

export interface FieldControlProps {
    id: string;
    'aria-invalid'?: true;
    'aria-describedby'?: string;
}

export interface FieldProps {
    label: string;
    labelHidden?: boolean;
    hint?: string;
    error?: string;
    className?: string;
    children: (control: FieldControlProps) => ReactNode;
}

export function Field({ label, labelHidden = false, hint, error, className, children }: Readonly<FieldProps>) {
    const id = useId();
    const hintId = hint ? `${id}-hint` : undefined;
    const errorId = error ? `${id}-error` : undefined;
    const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

    const wrapperClasses = ['relative flex flex-col gap-1.5', className ?? ''].filter(Boolean).join(' ');
    return (
        <div className={wrapperClasses}>
            <label htmlFor={id} className={labelHidden ? 'sr-only' : 'text-label font-semibold text-ink'}>
                {label}
            </label>
            {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
            {hint ? (
                <p id={hintId} className="text-caption text-ink-soft">
                    {hint}
                </p>
            ) : null}
            {error ? <FieldError id={errorId}>{error}</FieldError> : null}
        </div>
    );
}
