import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateLights, LIGHT_HUES, lightsBackground } from './lights.ts';

function sequence(values: readonly number[]): () => number {
    let index = 0;
    return () => {
        const value = values[index % values.length];
        index += 1;
        return value;
    };
}

describe('lights', () => {
    it('places at most one light per cell of the 3 by 4 grid', () => {
        const lights = generateLights(() => 0.5);
        assert.equal(lights.length, 12);

        const cells = new Set(lights.map((light) => `${light.row}:${light.col}`));
        assert.equal(cells.size, lights.length);
    });

    it('skips cells when the random roll is below 0.3', () => {
        const lights = generateLights(() => 0.1);
        assert.equal(lights.length, 0);
    });

    it('keeps positions inside the page and sizes and strengths within limits', () => {
        const lights = generateLights(sequence([0.3, 0.01, 0.99, 0.0, 0.5, 1.0, 0.72, 0.35, 0.88]));
        assert.ok(lights.length > 0);

        for (const light of lights) {
            assert.ok(light.x >= 0 && light.x <= 100, `x out of bounds: ${light.x}`);
            assert.ok(light.y >= 0 && light.y <= 100, `y out of bounds: ${light.y}`);
            assert.ok(light.size >= 130 && light.size <= 260, `size out of bounds: ${light.size}`);
            assert.ok(
                light.lightAlpha >= 0.36 && light.lightAlpha <= 0.6,
                `lightAlpha out of bounds: ${light.lightAlpha}`,
            );
            assert.ok(light.darkAlpha >= 0.2 && light.darkAlpha <= 0.38, `darkAlpha out of bounds: ${light.darkAlpha}`);
            assert.ok(LIGHT_HUES.includes(light.hue), `unexpected hue: ${light.hue}`);
        }
    });

    it('never picks the same hue twice in a row', () => {
        const lights = generateLights(() => 0.5);
        for (let i = 1; i < lights.length; i++) {
            assert.notEqual(lights[i].hue, lights[i - 1].hue);
        }
    });

    it('renders radial gradients using hue tokens and color-mix with no raw colors', () => {
        const lights = generateLights(() => 0.5);
        const bg = lightsBackground(lights);
        assert.ok(bg.includes('radial-gradient('));
        assert.ok(bg.includes('var(--light-hue-'));
        assert.ok(bg.includes('color-mix(in srgb,'));
        assert.ok(bg.includes('light-dark('));
        assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(bg));
        assert.ok(!/\brgba?\(/.test(bg));
    });

    it('returns empty string when there are no lights', () => {
        assert.equal(lightsBackground([]), '');
    });
});
