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
    className?: string;
}

export function Select({ label, value, options, onChange, className }: SelectProps) {
    const id = useId();
    const wrapperClasses = ['relative inline-flex max-w-full items-center', className ?? ''].filter(Boolean).join(' ');

    return (
        <div className={wrapperClasses}>
            <label htmlFor={id} className="sr-only">
                {label}
            </label>
            <select
                id={id}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className="glass-control select-control w-full max-w-full cursor-pointer appearance-none truncate rounded-round py-0 pl-4 pr-10 text-body font-semibold text-ink hover:bg-glass-control-hover md:text-label"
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
}
