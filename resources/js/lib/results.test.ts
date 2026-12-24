import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Result } from '../types/result.ts';
import { groupByDay, shareOfMax } from './results.ts';

function makeResult(id: number, startedAt: string): Result {
    return {
        id,
        started_at: startedAt,
        status: 'completed',
        trigger: 'scheduled',
        server_id: 1,
        error: null,
        download_bps: 1_000_000_000,
        upload_bps: 500_000_000,
        download_bytes: null,
        upload_bytes: null,
        ping_ms: 2,
        ping_jitter_ms: 0.2,
        download_latency_ms: null,
        download_jitter_ms: null,
        upload_latency_ms: null,
        upload_jitter_ms: null,
        packet_loss: 0,
        server: null,
    };
}

describe('groupByDay', () => {
    it('returns an empty list when given no results', () => {
        assert.deepEqual(groupByDay([], 'UTC'), []);
    });

    it('groups consecutive tests by day in the configured time zone and preserves order', () => {
        const results = [
            makeResult(1, '2026-12-24T02:00:00Z'), // 2026-12-23 21:00 in America/Guayaquil
            makeResult(2, '2026-12-23T15:00:00Z'), // 2026-12-23 10:00 in America/Guayaquil
            makeResult(3, '2026-12-23T04:59:00Z'), // 2026-12-22 23:59 in America/Guayaquil
            makeResult(4, '2026-12-22T12:00:00Z'), // 2026-12-22 07:00 in America/Guayaquil
        ];

        const groups = groupByDay(results, 'America/Guayaquil');

        assert.equal(groups.length, 2);
        assert.equal(groups[0].key, 'Wednesday 23 Dec 2026');
        assert.equal(groups[0].label, 'Wednesday 23 Dec');
        assert.deepEqual(
            groups[0].results.map((r) => r.id),
            [1, 2],
        );

        assert.equal(groups[1].key, 'Tuesday 22 Dec 2026');
        assert.equal(groups[1].label, 'Tuesday 22 Dec');
        assert.deepEqual(
            groups[1].results.map((r) => r.id),
            [3, 4],
        );
    });

    it('keeps the same day and month in different years apart', () => {
        const results = [makeResult(1, '2026-12-23T12:00:00Z'), makeResult(2, '2025-12-23T12:00:00Z')];

        const groups = groupByDay(results, 'UTC');

        assert.equal(groups.length, 2);
        assert.equal(groups[0].key, 'Wednesday 23 Dec 2026');
        assert.equal(groups[0].label, 'Wednesday 23 Dec');
        assert.equal(groups[1].key, 'Tuesday 23 Dec 2025');
        assert.equal(groups[1].label, 'Tuesday 23 Dec');
    });

    it('creates a new group when a day appears again later in the input', () => {
        const results = [
            makeResult(1, '2026-12-23T12:00:00Z'),
            makeResult(2, '2026-12-22T12:00:00Z'),
            makeResult(3, '2026-12-23T11:00:00Z'),
        ];

        const groups = groupByDay(results, 'UTC');

        assert.equal(groups.length, 3);
        assert.deepEqual(
            groups.map((g) => g.results.map((r) => r.id)),
            [[1], [2], [3]],
        );
    });
});

describe('shareOfMax', () => {
    it('returns 100 for the highest value', () => {
        assert.equal(shareOfMax(1443, 1443), 100);
    });

    it('returns the percentage share for smaller values', () => {
        const share = shareOfMax(76, 1443);
        assert.ok(share !== null);
        assert.ok(share > 5 && share < 5.5, `expected ~5.27, got ${share}`);
    });

    it('returns 0 for a zero value when max is positive', () => {
        assert.equal(shareOfMax(0, 100), 0);
    });

    it('returns null without a value', () => {
        assert.equal(shareOfMax(null, 100), null);
    });

    it('returns null when max is zero, negative, or null', () => {
        assert.equal(shareOfMax(50, 0), null);
        assert.equal(shareOfMax(50, -10), null);
        assert.equal(shareOfMax(50, null), null);
    });
});
