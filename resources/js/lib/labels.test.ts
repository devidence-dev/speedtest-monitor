import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { placeEndLabels } from './labels.ts';

describe('placeEndLabels', () => {
    it('returns an empty array for no labels', () => {
        assert.deepEqual(placeEndLabels([], 0, 100), []);
    });

    it('clamps a single label inside the chart area', () => {
        assert.deepEqual(placeEndLabels([{ key: 'a', text: 'Alpha', targetY: -10 }], 10, 90), [
            { key: 'a', text: 'Alpha', targetY: -10, y: 10 },
        ]);
        assert.deepEqual(placeEndLabels([{ key: 'a', text: 'Alpha', targetY: 120 }], 10, 90), [
            { key: 'a', text: 'Alpha', targetY: 120, y: 90 },
        ]);
    });

    it('separates equal end values by at least 14 px and keeps them inside the area', () => {
        const placed = placeEndLabels(
            [
                { key: 'a', text: 'Alpha', targetY: 50 },
                { key: 'b', text: 'Bravo', targetY: 50 },
                { key: 'c', text: 'Charlie', targetY: 50 },
            ],
            0,
            200,
        );
        assert.equal(placed.length, 3);
        assert.ok(placed[1].y - placed[0].y >= 14);
        assert.ok(placed[2].y - placed[1].y >= 14);
        assert.ok(placed.every((item) => item.y >= 0 && item.y <= 200));
    });

    it('pushes labels up when they would overflow the bottom boundary', () => {
        const placed = placeEndLabels(
            [
                { key: 'a', text: 'Alpha', targetY: 95 },
                { key: 'b', text: 'Bravo', targetY: 98 },
                { key: 'c', text: 'Charlie', targetY: 100 },
            ],
            0,
            100,
        );
        assert.equal(placed[2].y, 100);
        assert.equal(placed[1].y, 86);
        assert.equal(placed[0].y, 72);
    });

    it('keeps labels inside the area when more names than fit', () => {
        const placed = placeEndLabels(
            [
                { key: 'a', text: 'Alpha', targetY: 10 },
                { key: 'b', text: 'Bravo', targetY: 10 },
                { key: 'c', text: 'Charlie', targetY: 10 },
                { key: 'd', text: 'Delta', targetY: 10 },
            ],
            10,
            30,
            14,
        );
        assert.equal(placed[0].y, 10);
        assert.equal(placed[3].y, 30);
        assert.ok(placed.every((item) => item.y >= 10 && item.y <= 30));
    });
});
