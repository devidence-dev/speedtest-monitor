import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { interpolateCount } from './motion.ts';

describe('interpolateCount', () => {
    it('returns from at progress 0 and to at progress 1', () => {
        assert.equal(interpolateCount(1437, 1502, 0), 1437);
        assert.equal(interpolateCount(1437, 1502, 1), 1502);
    });

    it('clamps progress outside [0, 1]', () => {
        assert.equal(interpolateCount(100, 200, -0.5), 100);
        assert.equal(interpolateCount(100, 200, 1.5), 200);
    });

    it('eases smoothly between values', () => {
        const mid = interpolateCount(0, 100, 0.5);
        assert.ok(mid > 50 && mid < 100, `expected eased-out midpoint > 50, got ${mid}`);
    });

    it('handles counting down as well as up', () => {
        const mid = interpolateCount(1000, 500, 0.5);
        assert.ok(mid < 750 && mid > 500, `expected eased-out countdown value between 500 and 750, got ${mid}`);
    });
});
