import { browserStorage, type StorageLike } from './storage.ts';

export type Theme = 'auto' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'speedtest.theme';

export const THEME_CHANGE_EVENT = 'speedtest:theme-change';

export function parseTheme(value: string | null | undefined): Theme {
    if (value === 'light' || value === 'dark' || value === 'auto') {
        return value;
    }
    return 'auto';
}

export function themeAttribute(theme: Theme): 'light' | 'dark' | null {
    return theme === 'auto' ? null : theme;
}

export function readStoredTheme(storage?: Pick<StorageLike, 'getItem'> | null): Theme {
    const target = storage === undefined ? browserStorage() : storage;
    if (!target) {
        return 'auto';
    }
    try {
        return parseTheme(target.getItem(THEME_STORAGE_KEY));
    } catch {
        return 'auto';
    }
}

export function saveTheme(theme: Theme, storage?: StorageLike | null): void {
    const target = storage === undefined ? browserStorage() : storage;
    if (!target) {
        return;
    }
    try {
        target.setItem(THEME_STORAGE_KEY, theme);
    } catch {
        // Storage may be unavailable or blocked; keep working in memory.
    }
}

export function applyThemeAttribute(theme: Theme): void {
    if (typeof document === 'undefined') {
        return;
    }
    const attr = themeAttribute(theme);
    if (attr === null) {
        document.documentElement.removeAttribute('data-theme');
    } else {
        document.documentElement.setAttribute('data-theme', attr);
    }
}

export function setTheme(theme: Theme, options?: { reduceMotion?: boolean }): void {
    saveTheme(theme);
    const apply = () => {
        applyThemeAttribute(theme);
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: theme }));
        }
    };

    const reduceMotion = options?.reduceMotion ?? false;
    if (!reduceMotion && typeof document !== 'undefined' && typeof document.startViewTransition === 'function') {
        document.startViewTransition(apply);
    } else {
        apply();
    }
}
