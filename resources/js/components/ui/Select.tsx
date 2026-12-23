import { useId } from 'react';

export interface SelectOption {
    value: string;
    label: string;
}

export interface SelectProps {
    label: string;
    value: string;
    options: readonly SelectOption[];
    onChange: (value: string) => void;
    showLabel?: boolean;
    hint?: string;
    error?: string;
    name?: string;
    disabled?: boolean;
    className?: string;
}

export function Select({
    label,
    value,
    options,
    onChange,
    showLabel = false,
    hint,
    error,
    name,
    disabled = false,
    className,
}: Readonly<SelectProps>) {
    const id = useId();
    const hintId = hint ? `${id}-hint` : undefined;
    const errorId = error ? `${id}-error` : undefined;
    const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

    const control = (
        <div className="relative inline-flex w-full max-w-full items-center">
            <select
                id={id}
                name={name}
                value={value}
                disabled={disabled}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                onChange={(event) => onChange(event.target.value)}
                className={[
                    'glass-control select-control min-h-9 w-full max-w-full cursor-pointer appearance-none truncate rounded-round py-0 pl-4 pr-10 text-body font-semibold text-ink hover:bg-glass-control-hover disabled:cursor-not-allowed disabled:opacity-45 md:text-label',
                    error ? 'border-danger' : '',
                ]
                    .filter(Boolean)
                    .join(' ')}
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
            <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="none"
                className="pointer-events-none absolute right-3.5 h-4 w-4 text-ink-soft"
            >
                <path
                    d="M4 6l4 4 4-4"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
        </div>
    );

    if (!showLabel && !hint && !error) {
        const wrapperClasses = ['relative inline-flex max-w-full items-center', className ?? '']
            .filter(Boolean)
            .join(' ');
        return (
            <div className={wrapperClasses}>
                <label htmlFor={id} className="sr-only">
                    {label}
                </label>
                {control}
            </div>
        );
    }

    const wrapperClasses = ['flex flex-col gap-1.5', className ?? ''].filter(Boolean).join(' ');
    return (
        <div className={wrapperClasses}>
            <label htmlFor={id} className={showLabel ? 'text-label font-semibold text-ink' : 'sr-only'}>
                {label}
            </label>
            {control}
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
