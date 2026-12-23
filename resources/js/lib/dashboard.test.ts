import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ChartPoint } from '../types/result.ts';
import {
    buildSeries,
    dashboardHref,
    describeStatus,
    extractTimes,
    formatServer,
    LATENCY_SERIES_DEFS,
    rangeWindow,
    SPEED_SERIES_DEFS,
} from './dashboard.ts';

function point(overrides: Partial<ChartPoint> & { started_at: string }): ChartPoint {
    return {
        download_bps: null,
        upload_bps: null,
        ping_ms: null,
        ping_jitter_ms: null,
        download_latency_ms: null,
        download_jitter_ms: null,
        upload_latency_ms: null,
        upload_jitter_ms: null,
        ...overrides,
    };
}

describe('describeStatus', () => {
    it('prefers running state over scheduled time', () => {
        const now = Date.parse('2026-01-15T15:20:00Z');
        assert.deepEqual(describeStatus(true, '2026-01-15T16:00:00Z', 'America/Guayaquil', now), {
            label: 'Test running',
            value: null,
        });
    });

    it('reports when no test is scheduled or timestamp is invalid', () => {
        const now = Date.parse('2026-01-15T15:20:00Z');
        assert.deepEqual(describeStatus(false, null, 'UTC', now), {
            label: 'No test scheduled',
            value: null,
        });
        assert.deepEqual(describeStatus(false, 'invalid', 'UTC', now), {
            label: 'No test scheduled',
            value: null,
        });
    });

    it('shows only the time when next test is today in the configured time zone', () => {
        const now = Date.parse('2026-01-15T15:20:00Z'); // 10:20 in America/Guayaquil
        assert.deepEqual(describeStatus(false, '2026-01-15T16:00:00Z', 'America/Guayaquil', now), {
            label: 'Next test',
            value: '11:00',
        });
    });

    it('includes the date when next test is on another day in the configured time zone', () => {
        const now = Date.parse('2026-01-15T23:30:00Z'); // 18:30 on 15 Jan in America/Guayaquil
        // 2026-01-16T05:00:00Z is 00:00 on 16 Jan in America/Guayaquil
        assert.deepEqual(describeStatus(false, '2026-01-16T05:00:00Z', 'America/Guayaquil', now), {
            label: 'Next test',
            value: '16 Jan, 00:00',
        });
    });
});

describe('dashboardHref', () => {
    it('leaves out default range and server', () => {
        assert.equal(dashboardHref('24h', null), '/');
        assert.equal(dashboardHref('week', null), '/?range=week');
        assert.equal(dashboardHref('month', null), '/?range=month');
        assert.equal(dashboardHref('24h', 1234), '/?server=1234');
        assert.equal(dashboardHref('week', 1234), '/?range=week&server=1234');
        assert.equal(dashboardHref('month', 1234), '/?range=month&server=1234');
    });
});

describe('formatServer', () => {
    it('formats server name and location, or em dash when absent', () => {
        assert.equal(formatServer(null), '—');
        assert.equal(formatServer({ name: 'Example Net', location: 'Quito' }), 'Example Net, Quito');
        assert.equal(formatServer({ name: 'Example Net', location: '' }), 'Example Net');
    });
});

describe('rangeWindow', () => {
    it('returns the exact start and end for each range', () => {
        const now = Date.parse('2026-01-31T12:00:00Z');
        const hour = 3_600_000;
        assert.deepEqual(rangeWindow('24h', now), { startMs: now - 24 * hour, endMs: now });
        assert.deepEqual(rangeWindow('week', now), { startMs: now - 7 * 24 * hour, endMs: now });
        assert.deepEqual(rangeWindow('month', now), { startMs: now - 30 * 24 * hour, endMs: now });
    });
});

describe('buildSeries for speed', () => {
    it('converts bps to Mbps, keeps null gaps, and adds averages ignoring nulls', () => {
        const points = [
            point({ started_at: '2026-01-15T01:00:00Z', download_bps: 1_000_000_000, upload_bps: 500_000_000 }),
            point({ started_at: '2026-01-15T02:00:00Z' }),
            point({ started_at: '2026-01-15T03:00:00Z', download_bps: 1_400_000_000, upload_bps: 700_000_000 }),
        ];

        assert.deepEqual(extractTimes(points), [
            Date.parse('2026-01-15T01:00:00Z'),
            Date.parse('2026-01-15T02:00:00Z'),
            Date.parse('2026-01-15T03:00:00Z'),
        ]);

        const series = buildSeries(SPEED_SERIES_DEFS, points);
        assert.equal(series.length, 4);
        assert.deepEqual(series[0].values, [1000, null, 1400]);
        assert.deepEqual(series[1].values, [500, null, 700]);
        assert.equal(series[2].key, 'downloadAvg');
        assert.equal(series[2].isAverage, true);
        assert.deepEqual(series[2].values, [1200, 1200, 1200]);
        assert.equal(series[3].key, 'uploadAvg');
        assert.equal(series[3].isAverage, true);
        assert.deepEqual(series[3].values, [600, 600, 600]);
    });

    it('omits average series when all values are null', () => {
        const points = [point({ started_at: '2026-01-15T01:00:00Z', download_bps: 1_000_000_000 })];
        const series = buildSeries(SPEED_SERIES_DEFS, points);
        assert.deepEqual(
            series.map((s) => s.key),
            ['download', 'upload', 'downloadAvg'],
        );
    });
});

describe('buildSeries for latency', () => {
    it('builds all six latency series with null gaps preserved', () => {
        const points = [
            point({
                started_at: '2026-01-15T01:00:00Z',
                ping_ms: 1.5,
                ping_jitter_ms: 0.2,
                download_latency_ms: 3.4,
                download_jitter_ms: 0.5,
                upload_latency_ms: 20.1,
                upload_jitter_ms: 1.8,
            }),
            point({ started_at: '2026-01-15T02:00:00Z' }),
        ];

        const series = buildSeries(LATENCY_SERIES_DEFS, points);
        assert.deepEqual(
            series.map((s) => s.key),
            ['ping', 'pingJitter', 'downloadLatency', 'downloadJitter', 'uploadLatency', 'uploadJitter'],
        );
        assert.deepEqual(series[0].values, [1.5, null]);
        assert.deepEqual(series[1].values, [0.2, null]);
        assert.deepEqual(series[2].values, [3.4, null]);
        assert.deepEqual(series[3].values, [0.5, null]);
        assert.deepEqual(series[4].values, [20.1, null]);
        assert.deepEqual(series[5].values, [1.8, null]);
    });
});
