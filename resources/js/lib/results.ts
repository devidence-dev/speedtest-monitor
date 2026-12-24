import type { Result } from '../types/result.ts';

export interface DayGroup {
    key: string;
    label: string;
    results: Result[];
}

const dayFormatters = new Map<string, Intl.DateTimeFormat>();

function dayIdentity(instant: string, timeZone: string): { key: string; label: string } {
    let formatter = dayFormatters.get(timeZone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-GB', {
            weekday: 'long',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            timeZone,
        });
        dayFormatters.set(timeZone, formatter);
    }
    const parts = formatter.formatToParts(new Date(instant));
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
    const label = `${part('weekday')} ${part('day')} ${part('month')}`;

    return { key: `${label} ${part('year')}`, label };
}

export function groupByDay(results: readonly Result[], timeZone: string): DayGroup[] {
    const groups: DayGroup[] = [];

    for (const result of results) {
        const { key, label } = dayIdentity(result.started_at, timeZone);
        const last = groups.at(-1);
        if (last && last.key === key) {
            last.results.push(result);
        } else {
            groups.push({ key, label, results: [result] });
        }
    }

    return groups;
}

export function shareOfMax(value: number | null, max: number | null): number | null {
    if (value === null || max === null || max <= 0) {
        return null;
    }
    return Math.max(0, Math.min(100, (value / max) * 100));
}
