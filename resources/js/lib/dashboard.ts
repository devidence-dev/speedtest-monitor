import type { ChartPoint, Server } from '../types/result.ts';
import { formatDateTime, formatTime } from './format.ts';
import { average, type TimeRange } from './series.ts';

export type SeriesColorToken = '--series-download' | '--series-upload' | '--series-ping';

export interface ChartSeries {
    key: string;
    label: string;
    colorToken: SeriesColorToken;
    dashed: boolean;
    isAverage?: boolean;
    values: (number | null)[];
}

export interface SeriesDefinition extends Omit<ChartSeries, 'values'> {
    defaultVisible: boolean;
    value: (point: ChartPoint) => number | null;
}

export interface StatusDisplay {
    label: string;
    value: string | null;
}

export const SPEED_SERIES_KEY = 'speedtest.visibleSeries.speed';
export const LATENCY_SERIES_KEY = 'speedtest.visibleSeries.latency';

export const SPEED_SERIES_DEFS: readonly SeriesDefinition[] = [
    {
        key: 'download',
        label: 'Download',
        colorToken: '--series-download',
        dashed: false,
        defaultVisible: true,
        value: (point) => toMbps(point.download_bps),
    },
    {
        key: 'upload',
        label: 'Upload',
        colorToken: '--series-upload',
        dashed: false,
        defaultVisible: true,
        value: (point) => toMbps(point.upload_bps),
    },
    {
        key: 'downloadAvg',
        label: 'Avg. download',
        colorToken: '--series-download',
        dashed: true,
        isAverage: true,
        defaultVisible: true,
        value: (point) => toMbps(point.download_bps),
    },
    {
        key: 'uploadAvg',
        label: 'Avg. upload',
        colorToken: '--series-upload',
        dashed: true,
        isAverage: true,
        defaultVisible: true,
        value: (point) => toMbps(point.upload_bps),
    },
];

export const LATENCY_SERIES_DEFS: readonly SeriesDefinition[] = [
    {
        key: 'ping',
        label: 'Ping',
        colorToken: '--series-ping',
        dashed: false,
        defaultVisible: true,
        value: (point) => point.ping_ms,
    },
    {
        key: 'pingJitter',
        label: 'Ping jitter',
        colorToken: '--series-ping',
        dashed: true,
        defaultVisible: false,
        value: (point) => point.ping_jitter_ms,
    },
    {
        key: 'downloadLatency',
        label: 'Download latency',
        colorToken: '--series-download',
        dashed: false,
        defaultVisible: false,
        value: (point) => point.download_latency_ms,
    },
    {
        key: 'downloadJitter',
        label: 'Download jitter',
        colorToken: '--series-download',
        dashed: true,
        defaultVisible: false,
        value: (point) => point.download_jitter_ms,
    },
    {
        key: 'uploadLatency',
        label: 'Upload latency',
        colorToken: '--series-upload',
        dashed: false,
        defaultVisible: false,
        value: (point) => point.upload_latency_ms,
    },
    {
        key: 'uploadJitter',
        label: 'Upload jitter',
        colorToken: '--series-upload',
        dashed: true,
        defaultVisible: false,
        value: (point) => point.upload_jitter_ms,
    },
];

const HOUR_MS = 3_600_000;

const RANGE_DURATIONS: Record<TimeRange, number> = {
    '24h': 24 * HOUR_MS,
    week: 7 * 24 * HOUR_MS,
    month: 30 * 24 * HOUR_MS,
};

const dayFormatters = new Map<string, Intl.DateTimeFormat>();

function getDayFormatter(timeZone: string): Intl.DateTimeFormat {
    let formatter = dayFormatters.get(timeZone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-CA', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        });
        dayFormatters.set(timeZone, formatter);
    }
    return formatter;
}

export function describeStatus(
    running: boolean,
    nextTestAt: string | null,
    timeZone: string,
    nowMs: number,
): StatusDisplay {
    if (running) {
        return { label: 'Test running', value: null };
    }
    if (nextTestAt === null) {
        return { label: 'No test scheduled', value: null };
    }
    const nextDate = new Date(nextTestAt);
    if (Number.isNaN(nextDate.getTime())) {
        return { label: 'No test scheduled', value: null };
    }
    const dayFormatter = getDayFormatter(timeZone);
    const sameDay = dayFormatter.format(nextDate) === dayFormatter.format(nowMs);
    return {
        label: 'Next test',
        value: sameDay ? formatTime(nextDate, timeZone) : formatDateTime(nextDate, timeZone),
    };
}

export function dashboardHref(range: TimeRange, server: number | null): string {
    const params = new URLSearchParams();
    if (range !== '24h') {
        params.set('range', range);
    }
    if (server !== null) {
        params.set('server', String(server));
    }
    const query = params.toString();
    return query === '' ? '/' : `/?${query}`;
}

export function formatServer(server: Pick<Server, 'name' | 'location'> | null): string {
    if (server === null) {
        return '—';
    }
    return server.location ? `${server.name}, ${server.location}` : server.name;
}

export function rangeWindow(range: TimeRange, nowMs: number): { startMs: number; endMs: number } {
    return {
        startMs: nowMs - RANGE_DURATIONS[range],
        endMs: nowMs,
    };
}

export function extractTimes(points: readonly ChartPoint[]): number[] {
    return points.map((point) => Date.parse(point.started_at));
}

function toMbps(bps: number | null): number | null {
    return bps === null ? null : bps / 1_000_000;
}

/** An average repeats one value for every point, and is left out when nothing was measured. */
export function buildSeries(definitions: readonly SeriesDefinition[], points: readonly ChartPoint[]): ChartSeries[] {
    return definitions.flatMap(({ key, label, colorToken, dashed, isAverage, value }) => {
        const series = { key, label, colorToken, dashed, isAverage };
        const values = points.map(value);
        if (!isAverage) {
            return [{ ...series, values }];
        }
        const mean = average(values, (measured) => measured);
        return mean === null ? [] : [{ ...series, values: values.map(() => mean) }];
    });
}
