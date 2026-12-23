import { browserStorage, readJSON, type StorageLike, writeJSON } from './storage.ts';

export type TimeRange = '24h' | 'week' | 'month';

const HALF_HOUR_MS = 30 * 60 * 1000;

const clockFormatters = new Map<string, Intl.DateTimeFormat>();

function getClockFormatter(timeZone: string): Intl.DateTimeFormat {
    let formatter = clockFormatters.get(timeZone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-GB', {
            timeZone,
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        });
        clockFormatters.set(timeZone, formatter);
    }
    return formatter;
}

function localHourAndMinute(ms: number, formatter: Intl.DateTimeFormat): { hour: number; minute: number } {
    let hour = 0;
    let minute = 0;
    for (const part of formatter.formatToParts(ms)) {
        if (part.type === 'hour') {
            hour = Number(part.value);
        } else if (part.type === 'minute') {
            minute = Number(part.value);
        }
    }
    return { hour, minute };
}

export function buildAxisTicks(startMs: number, endMs: number, range: TimeRange, timeZone: string): number[] {
    if (endMs < startMs) {
        return [];
    }

    const formatter = getClockFormatter(timeZone);
    const ticks: number[] = [];
    let midnights = 0;

    const first = Math.ceil(startMs / HALF_HOUR_MS) * HALF_HOUR_MS;
    for (let ms = first; ms <= endMs; ms += HALF_HOUR_MS) {
        const { hour, minute } = localHourAndMinute(ms, formatter);
        if (minute !== 0) {
            continue;
        }
        if (range === '24h') {
            if (hour % 3 === 0) {
                ticks.push(ms);
            }
        } else if (hour === 0) {
            if (range === 'week' || midnights % 5 === 0) {
                ticks.push(ms);
            }
            midnights += 1;
        }
    }

    return ticks;
}

export function average<T>(points: readonly T[], pick: (point: T) => number | null): number | null {
    let sum = 0;
    let count = 0;
    for (const point of points) {
        const value = pick(point);
        if (value !== null) {
            sum += value;
            count += 1;
        }
    }
    return count === 0 ? null : sum / count;
}

export function loadVisibleSeries(
    key: string,
    known: readonly string[],
    defaults: readonly string[],
    storage: StorageLike | null = browserStorage(),
): string[] {
    const stored = readJSON(storage, key);
    if (!Array.isArray(stored)) {
        return [...defaults];
    }
    return known.filter((name) => stored.includes(name));
}

export function saveVisibleSeries(
    key: string,
    visible: readonly string[],
    storage: StorageLike | null = browserStorage(),
): void {
    writeJSON(storage, key, visible);
}
