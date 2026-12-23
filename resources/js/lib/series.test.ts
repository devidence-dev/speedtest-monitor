import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatTime } from './format.ts';
import { average, buildAxisTicks, loadVisibleSeries, saveVisibleSeries } from './series.ts';
import type { StorageLike } from './storage.ts';

function memoryStorage(initial: Record<string, string> = {}): StorageLike {
    const map = new Map<string, string>(Object.entries(initial));
    return {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value) => {
            map.set(key, value);
        },
    };
}

function throwingStorage(): StorageLike {
    return {
        getItem: () => {
            throw new Error('storage blocked');
        },
        setItem: () => {
            throw new Error('storage blocked');
        },
    };
}

describe('buildAxisTicks', () => {
    it('places ticks every 3 hours for 24h in UTC', () => {
        const start = Date.parse('2026-01-15T00:00:00Z');
        const end = Date.parse('2026-01-16T00:00:00Z');
        const ticks = buildAxisTicks(start, end, '24h', 'UTC');
        assert.deepEqual(
            ticks.map((ms) => formatTime(ms, 'UTC')),
            ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00', '00:00'],
        );
    });

    it('places ticks every midnight for week', () => {
        const start = Date.parse('2026-01-01T00:00:00Z');
        const end = Date.parse('2026-01-07T23:59:00Z');
        const ticks = buildAxisTicks(start, end, 'week', 'UTC');
        assert.equal(ticks.length, 7);
        assert.ok(ticks.every((ms) => formatTime(ms, 'UTC') === '00:00'));
    });

    it('places ticks every fifth midnight for month', () => {
        const start = Date.parse('2026-01-01T00:00:00Z');
        const end = Date.parse('2026-01-30T23:59:00Z');
        const ticks = buildAxisTicks(start, end, 'month', 'UTC');
        assert.deepEqual(
            ticks.map((ms) => new Date(ms).toISOString().slice(0, 10)),
            ['2026-01-01', '2026-01-06', '2026-01-11', '2026-01-16', '2026-01-21', '2026-01-26'],
        );
    });

    it('handles Europe/Madrid spring-forward DST on 2026-03-29', () => {
        const start = Date.parse('2026-03-28T23:00:00Z'); // 2026-03-29 00:00 CET
        const end = Date.parse('2026-03-29T22:00:00Z'); // 2026-03-30 00:00 CEST
        const ticks = buildAxisTicks(start, end, '24h', 'Europe/Madrid');
        assert.deepEqual(
            ticks.map((ms) => formatTime(ms, 'Europe/Madrid')),
            ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00', '00:00'],
        );
        // 00:00 CET -> 03:00 CEST is 2 real hours because 02:00 is skipped.
        assert.equal((ticks[1] - ticks[0]) / 3_600_000, 2);
    });

    it('handles Europe/Madrid fall-back DST on 2026-10-25', () => {
        const start = Date.parse('2026-10-24T22:00:00Z'); // 2026-10-25 00:00 CEST
        const end = Date.parse('2026-10-25T23:00:00Z'); // 2026-10-26 00:00 CET
        const ticks = buildAxisTicks(start, end, '24h', 'Europe/Madrid');
        assert.deepEqual(
            ticks.map((ms) => formatTime(ms, 'Europe/Madrid')),
            ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00', '00:00'],
        );
        // 00:00 CEST -> 03:00 CET is 4 real hours because 02:00 occurs twice.
        assert.equal((ticks[1] - ticks[0]) / 3_600_000, 4);
    });

    it('handles half-hour offset time zone Asia/Kolkata', () => {
        const start = Date.parse('2026-01-15T18:30:00Z'); // 2026-01-16 00:00 IST
        const end = Date.parse('2026-01-16T18:30:00Z'); // 2026-01-17 00:00 IST
        const ticks = buildAxisTicks(start, end, '24h', 'Asia/Kolkata');
        assert.deepEqual(
            ticks.map((ms) => formatTime(ms, 'Asia/Kolkata')),
            ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00', '00:00'],
        );
        const weekTicks = buildAxisTicks(
            Date.parse('2026-01-15T00:00:00Z'),
            Date.parse('2026-01-18T00:00:00Z'),
            'week',
            'Asia/Kolkata',
        );
        assert.equal(weekTicks.length, 3);
        assert.ok(weekTicks.every((ms) => formatTime(ms, 'Asia/Kolkata') === '00:00'));
    });

    it('returns an empty list when end precedes start', () => {
        assert.deepEqual(buildAxisTicks(1000, 0, '24h', 'UTC'), []);
    });
});

describe('average', () => {
    it('ignores null values', () => {
        const points = [{ v: 10 }, { v: null }, { v: 20 }, { v: 30 }];
        assert.equal(
            average(points, (p) => p.v),
            20,
        );
    });

    it('returns null when there are no non-null values', () => {
        assert.equal(
            average([], () => 1),
            null,
        );
        assert.equal(
            average([{ v: null }, { v: null }], (p) => p.v),
            null,
        );
    });
});

describe('visible series storage', () => {
    const known = ['ping', 'pj', 'dl', 'dj', 'ul', 'uj'];
    const defaults = ['ping'];
    const key = 'latency-series';

    it('round-trips valid series', () => {
        const storage = memoryStorage();
        saveVisibleSeries(key, ['ping', 'ul'], storage);
        assert.deepEqual(loadVisibleSeries(key, known, defaults, storage), ['ping', 'ul']);
    });

    it('falls back to defaults when storage is missing, empty, or unavailable', () => {
        assert.deepEqual(loadVisibleSeries(key, known, defaults, null), ['ping']);
        assert.deepEqual(loadVisibleSeries(key, known, defaults, memoryStorage()), ['ping']);
        assert.deepEqual(loadVisibleSeries(key, known, defaults, throwingStorage()), ['ping']);
    });

    it('falls back to defaults for invalid JSON or non-array values', () => {
        assert.deepEqual(loadVisibleSeries(key, known, defaults, memoryStorage({ [key]: '{bad' })), ['ping']);
        assert.deepEqual(loadVisibleSeries(key, known, defaults, memoryStorage({ [key]: '{"ping":true}' })), ['ping']);
        assert.deepEqual(loadVisibleSeries(key, known, defaults, memoryStorage({ [key]: '"ping"' })), ['ping']);
    });

    it('ignores unknown names, non-strings, and duplicates', () => {
        const storage = memoryStorage({ [key]: JSON.stringify(['ping', 'unknown', 42, 'ul', 'ping']) });
        assert.deepEqual(loadVisibleSeries(key, known, defaults, storage), ['ping', 'ul']);
    });

    it('preserves an explicitly empty selection', () => {
        const storage = memoryStorage({ [key]: '[]' });
        assert.deepEqual(loadVisibleSeries(key, known, defaults, storage), []);
    });

    it('swallows write errors when storage is unavailable', () => {
        assert.doesNotThrow(() => saveVisibleSeries(key, ['ping'], throwingStorage()));
        assert.doesNotThrow(() => saveVisibleSeries(key, ['ping'], null));
    });
});
