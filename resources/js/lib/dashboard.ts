import type { ChartPoint, Server } from '../types/result.ts';
import { formatDateTime, formatProviderName, formatTime } from './format.ts';
import { average, type TimeRange } from './series.ts';
import type { ServerSlots, Tone } from './servers.ts';

export type SeriesHue = 'download' | 'upload' | 'ping';

export type SeriesColorToken = `--series-${SeriesHue}-${Tone}`;

export interface XYPoint {
    x: number;
    y: number | null;
}

export interface ChartLine {
    key: string;
    serverId: number;
    hue: SeriesHue;
    label: string;
    shortLabel?: string;
    colorToken: SeriesColorToken;
    dashed: boolean;
    isAverage?: boolean;
    points: XYPoint[];
    showPoints: boolean;
    showHoverPoint: boolean;
    endLabel?: string;
    tooltipTitle?: string;
}

export interface SeriesDefinition {
    key: string;
    label: string;
    shortLabel?: string;
    hue: SeriesHue;
    colorToken: SeriesColorToken;
    dashed: boolean;
    isAverage?: boolean;
    defaultVisible: boolean;
    value: (point: ChartPoint) => number | null;
}

export interface StatusDisplay {
    label: string;
    value: string | null;
}

export const SPEED_SERIES_KEY = 'speedtest.visibleSeries.speed';
export const LATENCY_SERIES_KEY = 'speedtest.visibleSeries.latency';

const MAX_VISIBLE_POINTS = 24;

export function seriesColorToken(hue: SeriesHue, tone: Tone): SeriesColorToken {
    return `--series-${hue}-${tone}`;
}

export const SPEED_SERIES_DEFS: readonly SeriesDefinition[] = [
    {
        key: 'download',
        label: 'Download',
        hue: 'download',
        colorToken: '--series-download-1',
        dashed: false,
        defaultVisible: true,
        value: (point) => toMbps(point.download_bps),
    },
    {
        key: 'upload',
        label: 'Upload',
        hue: 'upload',
        colorToken: '--series-upload-1',
        dashed: false,
        defaultVisible: true,
        value: (point) => toMbps(point.upload_bps),
    },
    {
        key: 'downloadAvg',
        label: 'Avg. download',
        shortLabel: 'Avg.',
        hue: 'download',
        colorToken: '--series-download-1',
        dashed: true,
        isAverage: true,
        defaultVisible: true,
        value: (point) => toMbps(point.download_bps),
    },
    {
        key: 'uploadAvg',
        label: 'Avg. upload',
        shortLabel: 'Avg.',
        hue: 'upload',
        colorToken: '--series-upload-1',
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
        hue: 'ping',
        colorToken: '--series-ping-1',
        dashed: false,
        defaultVisible: true,
        value: (point) => point.ping_ms,
    },
    {
        key: 'pingJitter',
        label: 'Ping jitter',
        shortLabel: 'Jitter',
        hue: 'ping',
        colorToken: '--series-ping-1',
        dashed: true,
        defaultVisible: false,
        value: (point) => point.ping_jitter_ms,
    },
    {
        key: 'downloadLatency',
        label: 'Download latency',
        hue: 'download',
        colorToken: '--series-download-1',
        dashed: false,
        defaultVisible: false,
        value: (point) => point.download_latency_ms,
    },
    {
        key: 'downloadJitter',
        label: 'Download jitter',
        shortLabel: 'Jitter',
        hue: 'download',
        colorToken: '--series-download-1',
        dashed: true,
        defaultVisible: false,
        value: (point) => point.download_jitter_ms,
    },
    {
        key: 'uploadLatency',
        label: 'Upload latency',
        hue: 'upload',
        colorToken: '--series-upload-1',
        dashed: false,
        defaultVisible: false,
        value: (point) => point.upload_latency_ms,
    },
    {
        key: 'uploadJitter',
        label: 'Upload jitter',
        shortLabel: 'Jitter',
        hue: 'upload',
        colorToken: '--series-upload-1',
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

export function dashboardHref(range: TimeRange): string {
    return range === '24h' ? '/' : `/?range=${range}`;
}

export function formatServer(server: Pick<Server, 'name' | 'location'> | null): string {
    if (server === null) {
        return '—';
    }
    const name = formatProviderName(server.name);
    return server.location ? `${name}, ${server.location}` : name;
}

export function rangeWindow(range: TimeRange, nowMs: number): { startMs: number; endMs: number } {
    return {
        startMs: nowMs - RANGE_DURATIONS[range],
        endMs: nowMs,
    };
}

function toMbps(bps: number | null): number | null {
    return bps === null ? null : bps / 1_000_000;
}

function buildAveragePoints(times: readonly number[], avg: number, startMs: number, endMs: number): XYPoint[] {
    const points: XYPoint[] = [];
    if (times.length === 0 || times[0] > startMs) {
        points.push({ x: startMs, y: avg });
    }
    for (const time of times) {
        if (time >= startMs && time <= endMs) {
            points.push({ x: time, y: avg });
        }
    }
    const last = times.at(-1);
    if (last === undefined || last < endMs) {
        points.push({ x: endMs, y: avg });
    }
    return points;
}

export interface BuildServerLinesOptions {
    definitions: readonly SeriesDefinition[];
    visibleKeys: readonly string[];
    points: readonly ChartPoint[];
    slots: ServerSlots;
    /** Names by server ID. Lines of a server without a name show none. */
    names: ReadonlyMap<number, string>;
    startMs: number;
    endMs: number;
}

/** Builds the lines of each visible server. Points without a server belong to no line. */
export function buildServerLines({
    definitions,
    visibleKeys,
    points,
    slots,
    names,
    startMs,
    endMs,
}: BuildServerLinesOptions): ChartLine[] {
    const visible = definitions.filter((definition) => visibleKeys.includes(definition.key));

    return slots.flatMap((serverId, slot) => {
        const tests = points.filter((point) => serverId !== null && point.server_id === serverId);
        if (serverId === null || tests.length === 0) {
            return [];
        }
        const name = names.get(serverId);
        const times = tests.map((test) => Date.parse(test.started_at));

        return visible.flatMap((definition): ChartLine[] => {
            const values = tests.map(definition.value);
            const line = {
                key: `${serverId}:${definition.key}`,
                serverId,
                hue: definition.hue,
                label: definition.label,
                shortLabel: definition.shortLabel,
                colorToken: seriesColorToken(definition.hue, (slot + 1) as Tone),
                dashed: definition.dashed,
                isAverage: Boolean(definition.isAverage),
                tooltipTitle: name,
            };
            if (definition.isAverage) {
                const mean = average(values, (value) => value);
                return mean === null
                    ? []
                    : [
                          {
                              ...line,
                              points: buildAveragePoints(times, mean, startMs, endMs),
                              showPoints: false,
                              showHoverPoint: false,
                          },
                      ];
            }
            return [
                {
                    ...line,
                    points: times.map((x, index) => ({ x, y: values[index] })),
                    showPoints: tests.length <= MAX_VISIBLE_POINTS,
                    showHoverPoint: true,
                    // A single server needs no name on its lines.
                    endLabel: definition.dashed || names.size < 2 ? undefined : name,
                },
            ];
        });
    });
}
