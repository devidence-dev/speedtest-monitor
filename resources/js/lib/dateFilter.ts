export const DATE_FILTER_DEBOUNCE_MS = 300;
export const MAX_DATE_FILTER_LENGTH = 50;

export function normalizeDateFilter(raw: string): string {
    return raw.trim().slice(0, MAX_DATE_FILTER_LENGTH);
}

export function dateFilterQuery(raw: string): Record<string, string> {
    const trimmed = normalizeDateFilter(raw);
    return trimmed === '' ? {} : { date: trimmed };
}

export interface Debouncer<T> {
    schedule: (value: T) => void;
    cancel: () => void;
}

export function createDebouncer<T>(callback: (value: T) => void, delayMs: number): Debouncer<T> {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const cancel = () => {
        if (timer !== null) {
            clearTimeout(timer);
            timer = null;
        }
    };

    const schedule = (value: T) => {
        cancel();
        timer = setTimeout(() => {
            timer = null;
            callback(value);
        }, delayMs);
    };

    return { schedule, cancel };
}
