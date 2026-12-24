export const UNKNOWN = '—';

type DateInput = string | number | Date | null;

const integerFormatter = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
});

const decimalFormatter = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
});

const percentFormatter = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 1,
});

const dateFormatters = new Map<string, Intl.DateTimeFormat>();
const timeFormatters = new Map<string, Intl.DateTimeFormat>();
const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>();

function getFormatter(
    cache: Map<string, Intl.DateTimeFormat>,
    timeZone: string,
    options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
    let formatter = cache.get(timeZone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-GB', { ...options, timeZone });
        cache.set(timeZone, formatter);
    }
    return formatter;
}

function toDate(value: DateInput): Date | null {
    if (value === null) {
        return null;
    }
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function formatSpeed(bitsPerSecond: number | null): string {
    if (bitsPerSecond === null) {
        return UNKNOWN;
    }
    return integerFormatter.format(Math.round(bitsPerSecond / 1_000_000));
}

export function formatLatency(milliseconds: number | null): string {
    if (milliseconds === null) {
        return UNKNOWN;
    }
    return decimalFormatter.format(milliseconds);
}

export function formatPercent(value: number | null): string {
    if (value === null) {
        return UNKNOWN;
    }
    return percentFormatter.format(value);
}

export function formatDate(value: DateInput, timeZone: string): string {
    const date = toDate(value);
    if (date === null) {
        return UNKNOWN;
    }
    return getFormatter(dateFormatters, timeZone, {
        day: 'numeric',
        month: 'short',
    }).format(date);
}

export function formatTime(value: DateInput, timeZone: string): string {
    const date = toDate(value);
    if (date === null) {
        return UNKNOWN;
    }
    return getFormatter(timeFormatters, timeZone, {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).format(date);
}

export function formatDateTime(value: DateInput, timeZone: string): string {
    const date = toDate(value);
    if (date === null) {
        return UNKNOWN;
    }
    return getFormatter(dateTimeFormatters, timeZone, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).format(date);
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'] as const;

const byteFormatter = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 1,
});

export function formatBytes(bytes: number): string {
    if (bytes <= 0 || !Number.isFinite(bytes)) {
        return '0 B';
    }
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1000 && unitIndex < BYTE_UNITS.length - 1) {
        value /= 1000;
        unitIndex++;
    }
    return `${byteFormatter.format(value)} ${BYTE_UNITS[unitIndex]}`;
}

export function formatRetentionConfirmation(count: number, days: number): string {
    const resultWord = count === 1 ? 'result' : 'results';
    const dayWord = days === 1 ? 'day' : 'days';
    return `${new Intl.NumberFormat('en-US').format(count)} ${resultWord} older than ${days} ${dayWord} will be deleted for good.`;
}

export function formatTestCount(count: number): string {
    return `${new Intl.NumberFormat('en-US').format(count)} ${count === 1 ? 'test' : 'tests'}`;
}

const WORD_LETTERS = /\p{L}+/gu;

export function formatProviderName(name: string): string {
    return name.replace(WORD_LETTERS, (word) => {
        const chars = [...word];
        if (chars.length >= 4 && word === word.toUpperCase() && word !== word.toLowerCase()) {
            return chars[0].toUpperCase() + chars.slice(1).join('').toLowerCase();
        }
        return word;
    });
}
