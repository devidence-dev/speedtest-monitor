import { type InputHTMLAttributes, useId } from 'react';

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
    label: string;
    hint?: string;
    error?: string;
    wrapperClassName?: string;
}

export function TextField({ label, hint, error, wrapperClassName, className, ...props }: Readonly<TextFieldProps>) {
    const id = useId();
    const hintId = hint ? `${id}-hint` : undefined;
    const errorId = error ? `${id}-error` : undefined;
    const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

    const wrapperClasses = ['flex flex-col gap-1.5', wrapperClassName ?? ''].filter(Boolean).join(' ');
    const inputClasses = [
        'glass-control min-h-9 w-full rounded-control px-3.5 py-1.5 text-body text-ink placeholder:text-ink-soft md:text-label disabled:cursor-not-allowed disabled:opacity-45',
        error ? 'border-danger' : '',
        className ?? '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <div className={wrapperClasses}>
            <label htmlFor={id} className="text-label font-semibold text-ink">
                {label}
            </label>
            <input
                id={id}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                className={inputClasses}
                {...props}
            />
            {hint ? (
                <p id={hintId} className="text-caption text-ink-soft">
                    {hint}
                </p>
            ) : null}
            {error ? (
                <p id={errorId} role="alert" className="text-caption font-medium text-danger">
                    {error}
                </p>
            ) : null}
        </div>
    );
}
