import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ChartPoint } from '../types/result.ts';
import {
    buildServerLines,
    dashboardHref,
    describeStatus,
    formatServer,
    LATENCY_SERIES_DEFS,
    rangeWindow,
    SPEED_SERIES_DEFS,
    seriesColorToken,
} from './dashboard.ts';

function point(overrides: Partial<ChartPoint> & { started_at: string }): ChartPoint {
    return {
        server_id: 10,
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
        assert.deepEqual(describeStatus(false, '2026-01-16T05:00:00Z', 'America/Guayaquil', now), {
            label: 'Next test',
            value: '16 Jan, 00:00',
        });
    });
});

describe('dashboardHref', () => {
    it('leaves out the default range', () => {
        assert.equal(dashboardHref('24h'), '/');
        assert.equal(dashboardHref('week'), '/?range=week');
        assert.equal(dashboardHref('month'), '/?range=month');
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

describe('seriesColorToken', () => {
    it('combines hue and tone into a CSS custom property name', () => {
        assert.equal(seriesColorToken('download', 1), '--series-download-1');
        assert.equal(seriesColorToken('upload', 2), '--series-upload-2');
        assert.equal(seriesColorToken('ping', 3), '--series-ping-3');
    });
});

describe('buildServerLines', () => {
    const startMs = Date.parse('2026-01-15T00:00:00Z');
    const endMs = Date.parse('2026-01-15T06:00:00Z');
    const labels = new Map([
        [10, 'Alpha Net'],
        [20, 'Beta Net'],
    ]);

    it('separates two servers with interleaved times and keeps each failed test as its own gap', () => {
        const points = [
            point({ started_at: '2026-01-15T01:00:00Z', server_id: 10, ping_ms: 2 }),
            point({ started_at: '2026-01-15T02:00:00Z', server_id: 20, ping_ms: 18 }),
            point({ started_at: '2026-01-15T03:00:00Z', server_id: 10 }), // failed for server 10
            point({ started_at: '2026-01-15T04:00:00Z', server_id: 20 }), // failed for server 20
            point({ started_at: '2026-01-15T05:00:00Z', server_id: 10, ping_ms: 4 }),
            point({ started_at: '2026-01-15T05:30:00Z', server_id: 20, ping_ms: 20 }),
            point({ started_at: '2026-01-15T05:45:00Z', server_id: null, ping_ms: null }), // no server
        ];

        const lines = buildServerLines({
            definitions: LATENCY_SERIES_DEFS,
            visibleKeys: ['ping'],
            points,
            slots: [10, 20, null],
            names: labels,
            startMs,
            endMs,
        });

        assert.equal(lines.length, 2);
        assert.equal(lines[0].colorToken, '--series-ping-1');
        assert.equal(lines[0].endLabel, 'Alpha Net');
        assert.equal(lines[0].tooltipTitle, 'Alpha Net');
        assert.deepEqual(lines[0].points, [
            { x: Date.parse('2026-01-15T01:00:00Z'), y: 2 },
            { x: Date.parse('2026-01-15T03:00:00Z'), y: null },
            { x: Date.parse('2026-01-15T05:00:00Z'), y: 4 },
        ]);

        assert.equal(lines[1].colorToken, '--series-ping-2');
        assert.equal(lines[1].endLabel, 'Beta Net');
        assert.equal(lines[1].tooltipTitle, 'Beta Net');
        assert.deepEqual(lines[1].points, [
            { x: Date.parse('2026-01-15T02:00:00Z'), y: 18 },
            { x: Date.parse('2026-01-15T04:00:00Z'), y: null },
            { x: Date.parse('2026-01-15T05:30:00Z'), y: 20 },
        ]);
    });

    it('builds averages with start and end points and omits averages without values', () => {
        const points = [
            point({ started_at: '2026-01-15T01:00:00Z', server_id: 10, download_bps: 1_000_000_000 }),
            point({ started_at: '2026-01-15T03:00:00Z', server_id: 10 }),
            point({ started_at: '2026-01-15T05:00:00Z', server_id: 10, download_bps: 1_400_000_000 }),
        ];

        const lines = buildServerLines({
            definitions: SPEED_SERIES_DEFS,
            visibleKeys: ['download', 'downloadAvg', 'uploadAvg'],
            points,
            slots: [10, null, null],
            names: new Map(),
            startMs,
            endMs,
        });

        assert.deepEqual(
            lines.map((line) => line.key),
            ['10:download', '10:downloadAvg'],
        );
        assert.equal(lines[0].endLabel, undefined);
        assert.equal(lines[0].tooltipTitle, undefined);
        assert.equal(lines[0].showPoints, true);
        assert.equal(lines[0].showHoverPoint, true);

        assert.equal(lines[1].showPoints, false);
        assert.equal(lines[1].showHoverPoint, false);
        assert.equal(lines[1].endLabel, undefined);
        assert.deepEqual(lines[1].points, [
            { x: startMs, y: 1200 },
            { x: Date.parse('2026-01-15T01:00:00Z'), y: 1200 },
            { x: Date.parse('2026-01-15T03:00:00Z'), y: 1200 },
            { x: Date.parse('2026-01-15T05:00:00Z'), y: 1200 },
            { x: endMs, y: 1200 },
        ]);
    });

    it('names a single server in the tooltip but not at the end of its line', () => {
        const [line] = buildServerLines({
            definitions: SPEED_SERIES_DEFS,
            visibleKeys: ['download'],
            points: [point({ started_at: '2026-01-15T01:00:00Z', server_id: 10, download_bps: 1_000_000_000 })],
            slots: [10, null, null],
            names: new Map([[10, 'Alpha Net']]),
            startMs,
            endMs,
        });

        assert.equal(line.tooltipTitle, 'Alpha Net');
        assert.equal(line.endLabel, undefined);
    });

    it('hides point dots when a server has more than 24 points', () => {
        const points = Array.from({ length: 25 }, (_, i) =>
            point({
                started_at: new Date(startMs + i * 60_000).toISOString(),
                server_id: 10,
                ping_ms: 5,
            }),
        );

        const lines = buildServerLines({
            definitions: LATENCY_SERIES_DEFS,
            visibleKeys: ['ping'],
            points,
            slots: [10, null, null],
            names: new Map(),
            startMs,
            endMs,
        });

        assert.equal(lines[0].showPoints, false);
        assert.equal(lines[0].showHoverPoint, true);
    });
});
