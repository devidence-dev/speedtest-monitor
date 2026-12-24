import { useReducedMotion } from 'motion/react';
import { type CSSProperties, useState } from 'react';
import { readStoredTheme, setTheme, type Theme } from '../../lib/theme';

const OPTIONS: readonly { value: Theme; label: string }[] = [
    { value: 'auto', label: 'Auto' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
];

function ThemeIcon({ theme }: Readonly<{ theme: Theme }>) {
    if (theme === 'auto') {
        return (
            <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
            >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 3v18a9 9 0 0 0 0-18Z" fill="currentColor" stroke="none" />
            </svg>
        );
    }
    if (theme === 'light') {
        return (
            <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
            >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
            </svg>
        );
    }
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
        </svg>
    );
}

export function ThemeSwitch({ className }: Readonly<{ className?: string }>) {
    const [selected, setSelected] = useState<Theme>(() => readStoredTheme());
    const reduceMotion = useReducedMotion() ?? false;

    const handleSelect = (next: Theme) => {
        setSelected(next);
        setTheme(next, { reduceMotion });
    };

    const activeIndex = OPTIONS.findIndex((option) => option.value === selected);
    const style = {
        '--count': OPTIONS.length,
        '--index': Math.max(0, activeIndex),
    } as CSSProperties;
    const classes = ['segmented segmented-icons glass-control', className ?? ''].filter(Boolean).join(' ');

    return (
        <fieldset className={classes} style={style} aria-label="Theme" data-has-current={activeIndex >= 0}>
            {OPTIONS.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    aria-label={option.label}
                    aria-pressed={selected === option.value}
                    title={option.label}
                    onClick={() => handleSelect(option.value)}
                >
                    <ThemeIcon theme={option.value} />
                </button>
            ))}
        </fieldset>
    );
}
