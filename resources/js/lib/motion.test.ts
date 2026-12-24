import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { interpolateCount, presenceMotion } from './motion.ts';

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

describe('presenceMotion', () => {
    const options = {
        enter: { y: -4, scale: 0.97 },
        leave: { y: -4, scale: 0.97 },
        duration: 0.18,
        ease: [0.2, 0, 0, 1] as [number, number, number, number],
    };

    it('animates the offsets and scale in and out', () => {
        const motion = presenceMotion(false, options);
        assert.deepEqual(motion.initial, { opacity: 0, y: -4, scale: 0.97 });
        assert.deepEqual(motion.animate, { opacity: 1, y: 0, scale: 1 });
        assert.deepEqual(motion.exit, { opacity: 0, y: -4, scale: 0.97 });
        assert.deepEqual(motion.transition, { duration: 0.18, ease: [0.2, 0, 0, 1] });
    });

    it('leaves out scale when no scale is given', () => {
        const motion = presenceMotion(false, { ...options, enter: { y: 6 }, leave: { y: -6 } });
        assert.deepEqual(motion.initial, { opacity: 0, y: 6 });
        assert.deepEqual(motion.animate, { opacity: 1, y: 0 });
        assert.deepEqual(motion.exit, { opacity: 0, y: -6 });
    });

    it('stops animating for reduced motion', () => {
        const motion = presenceMotion(true, options);
        assert.equal(motion.initial, false);
        assert.deepEqual(motion.animate, { opacity: 1, y: 0, scale: 1 });
        assert.deepEqual(motion.exit, { opacity: 0, transition: { duration: 0 } });
        assert.deepEqual(motion.transition, { duration: 0 });
    });
});
