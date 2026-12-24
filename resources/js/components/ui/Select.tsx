import { Field } from './Field';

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
    return (
        <Field label={label} labelHidden={!showLabel} hint={hint} error={error} className={className}>
            {(control) => (
                <div className="relative inline-flex w-full max-w-full items-center">
                    <select
                        {...control}
                        name={name}
                        value={value}
                        disabled={disabled}
                        onChange={(event) => onChange(event.target.value)}
                        className={[
                            'glass-field select-control min-h-control w-full max-w-full truncate rounded-round py-0 pl-4 pr-10 text-body font-semibold text-ink md:text-label',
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
                        className="pointer-events-none absolute right-3.5 z-1 h-4 w-4 text-ink-soft"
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
            )}
        </Field>
    );
}
