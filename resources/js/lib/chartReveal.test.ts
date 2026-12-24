import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    endLabelOpacity,
    isRevealActive,
    lineRevealProgress,
    lineRevealRaw,
    lineTipOpacity,
    REVEAL_DURATION_MS,
    REVEAL_STAGGER_MS,
    updateRevealStarts,
} from './chartReveal.ts';

describe('chartReveal', () => {
    it('uses 1100ms duration and 160ms stagger', () => {
        assert.equal(REVEAL_DURATION_MS, 1100);
        assert.equal(REVEAL_STAGGER_MS, 160);
    });

    it('staggers the lines in the given order on first show', () => {
        const next = updateRevealStarts(null, '24h', ['1:download', '1:upload', '1:downloadAvg', '1:uploadAvg'], 1000);
        assert.equal(next.revealKey, '24h');
        assert.equal(next.starts.get('1:download'), 1000);
        assert.equal(next.starts.get('1:upload'), 1000 + REVEAL_STAGGER_MS);
        assert.equal(next.starts.get('1:downloadAvg'), 1000 + REVEAL_STAGGER_MS * 2);
        assert.equal(next.starts.get('1:uploadAvg'), 1000 + REVEAL_STAGGER_MS * 3);
    });

    it('keeps existing start times when the same keys arrive with new data (refresh)', () => {
        const initial = updateRevealStarts(null, '24h', ['1:download', '1:upload'], 1000);
        const refreshed = updateRevealStarts(initial, '24h', ['1:download', '1:upload'], 61_000);
        assert.equal(refreshed.starts.get('1:download'), 1000);
        assert.equal(refreshed.starts.get('1:upload'), 1000 + REVEAL_STAGGER_MS);
    });

    it('starts only newly added keys, in order, from now', () => {
        const initial = updateRevealStarts(null, '24h', ['1:download'], 1000);
        const added = updateRevealStarts(initial, '24h', ['1:download', '2:download', '2:downloadAvg'], 1500);
        assert.equal(added.starts.get('1:download'), 1000);
        assert.equal(added.starts.get('2:download'), 1500);
        assert.equal(added.starts.get('2:downloadAvg'), 1500 + REVEAL_STAGGER_MS);
    });

    it('forgets keys that are no longer present', () => {
        const initial = updateRevealStarts(null, '24h', ['1:download', '1:upload'], 1000);
        const removed = updateRevealStarts(initial, '24h', ['1:download'], 1500);
        assert.equal(removed.starts.has('1:upload'), false);
        assert.equal(removed.starts.get('1:download'), 1000);
    });

    it('restarts all lines staggered when revealKey changes', () => {
        const initial = updateRevealStarts(null, '24h', ['1:download', '1:upload'], 1000);
        const nextRange = updateRevealStarts(initial, 'week', ['1:download', '1:upload'], 5000);
        assert.equal(nextRange.revealKey, 'week');
        assert.equal(nextRange.starts.get('1:download'), 5000);
        assert.equal(nextRange.starts.get('1:upload'), 5000 + REVEAL_STAGGER_MS);
    });

    it('computes sine-eased progress clamped to 0..1 over REVEAL_DURATION_MS', () => {
        assert.equal(lineRevealRaw(1000, 900), 0);
        assert.equal(lineRevealProgress(1000, 900), 0);
        assert.equal(lineRevealProgress(1000, 1000), 0);
        assert.equal(lineRevealProgress(1000, 1000 + REVEAL_DURATION_MS), 1);
        assert.equal(lineRevealProgress(1000, 1000 + REVEAL_DURATION_MS + 500), 1);

        const quarter = lineRevealProgress(1000, 1000 + REVEAL_DURATION_MS / 4);
        const mid = lineRevealProgress(1000, 1000 + REVEAL_DURATION_MS / 2);
        const threeQuarter = lineRevealProgress(1000, 1000 + (REVEAL_DURATION_MS * 3) / 4);

        assert.ok(Math.abs(mid - 0.5) < 1e-6, `expected 0.5 at halfway, got ${mid}`);
        assert.ok(quarter > 0 && quarter < 0.25, `expected sine ease-in-out at 1/4, got ${quarter}`);
        assert.ok(threeQuarter > 0.75 && threeQuarter < 1, `expected sine ease-in-out at 3/4, got ${threeQuarter}`);
    });

    it('fades the tip out near the end and hides it before start', () => {
        assert.equal(lineTipOpacity(0), 0);
        assert.equal(lineTipOpacity(0.5), 1);
        assert.ok(lineTipOpacity(0.95) > 0 && lineTipOpacity(0.95) < 1);
        assert.equal(lineTipOpacity(1), 0);
    });

    it('fades end labels in when a line is nearly done', () => {
        assert.equal(endLabelOpacity(0), 0);
        assert.equal(endLabelOpacity(0.75), 0);
        assert.ok(endLabelOpacity(0.9) > 0 && endLabelOpacity(0.9) < 1);
        assert.equal(endLabelOpacity(1), 1);
    });

    it('reports whether any line is still animating', () => {
        const state = updateRevealStarts(null, '24h', ['1:download', '1:upload'], 1000);
        assert.equal(isRevealActive(state.starts, 1000), true);
        assert.equal(isRevealActive(state.starts, 1000 + REVEAL_DURATION_MS), true);
        assert.equal(isRevealActive(state.starts, 1000 + REVEAL_STAGGER_MS + REVEAL_DURATION_MS), false);
    });
});
