import type { InputHTMLAttributes } from 'react';

export interface SearchFieldProps extends InputHTMLAttributes<HTMLInputElement> {
    label: string;
}

/** A search input with a magnifier. The text is 16px on phones so iOS does not zoom on focus. */
export function SearchField({ label, ...props }: Readonly<SearchFieldProps>) {
    return (
        <label className="relative block">
            <span className="sr-only">{label}</span>
            <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                aria-hidden="true"
                className="pointer-events-none absolute top-3.5 left-3.5 z-1 text-ink-soft"
            >
                <circle cx="7" cy="7" r="4.5" />
                <path d="M10.5 10.5L14 14" />
            </svg>
            <input
                aria-label={label}
                className="glass-field min-h-control w-full rounded-round py-0 pr-4 pl-10 text-body text-ink placeholder:text-ink-soft md:text-label"
                {...props}
            />
        </label>
    );
}
