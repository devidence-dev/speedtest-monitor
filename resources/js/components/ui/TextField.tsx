import type { InputHTMLAttributes } from 'react';
import { Field } from './Field';

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
    label: string;
    hint?: string;
    error?: string;
    wrapperClassName?: string;
}

export function TextField({ label, hint, error, wrapperClassName, className, ...props }: Readonly<TextFieldProps>) {
    const inputClasses = [
        'glass-field min-h-control w-full rounded-control px-3.5 py-1.5 text-body text-ink placeholder:text-ink-soft md:text-label',
        error ? 'border-danger' : '',
        className ?? '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <Field label={label} hint={hint} error={error} className={wrapperClassName}>
            {(control) => <input {...control} className={inputClasses} {...props} />}
        </Field>
    );
}
