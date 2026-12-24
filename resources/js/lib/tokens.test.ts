import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

const TOKENS_PATH = resolve(import.meta.dirname, '../../css/tokens.css');

function extractLightDark(css: string, token: string): { light: string; dark: string } {
    const pattern = new RegExp(`${token}\\s*:\\s*light-dark\\(\\s*([^,]+?)\\s*,\\s*([^)]+?)\\s*\\)`);
    const match = css.match(pattern);
    assert.ok(match, `token ${token} with light-dark() not found in tokens.css`);
    return { light: match[1].trim(), dark: match[2].trim() };
}

function parseHexColor(value: string): [number, number, number] {
    const match = value.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
    assert.ok(match, `expected hex color, got ${value}`);
    const hex = match[1];
    if (hex.length === 3) {
        return [
            Number.parseInt(hex[0] + hex[0], 16),
            Number.parseInt(hex[1] + hex[1], 16),
            Number.parseInt(hex[2] + hex[2], 16),
        ];
    }
    return [
        Number.parseInt(hex.slice(0, 2), 16),
        Number.parseInt(hex.slice(2, 4), 16),
        Number.parseInt(hex.slice(4, 6), 16),
    ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
    const toLinear = (channel: number) => {
        const s = channel / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(fg: string, bg: string): number {
    const l1 = relativeLuminance(parseHexColor(fg));
    const l2 = relativeLuminance(parseHexColor(bg));
    const [lighter, darker] = l1 >= l2 ? [l1, l2] : [l2, l1];
    return (lighter + 0.05) / (darker + 0.05);
}

describe('tokens.css contrast and definitions', () => {
    const css = readFileSync(TOKENS_PATH, 'utf8');

    it('defines --on-accent, --glass-popover, and --glass-well with light-dark()', () => {
        for (const token of ['--on-accent', '--glass-popover', '--glass-well']) {
            extractLightDark(css, token);
        }
    });

    it('has at least 4.5:1 contrast for --on-accent on --accent in both themes', () => {
        const fg = extractLightDark(css, '--on-accent');
        const bg = extractLightDark(css, '--accent');
        const lightRatio = contrastRatio(fg.light, bg.light);
        const darkRatio = contrastRatio(fg.dark, bg.dark);
        assert.ok(lightRatio >= 4.5, `light contrast ${lightRatio.toFixed(2)} < 4.5`);
        assert.ok(darkRatio >= 4.5, `dark contrast ${darkRatio.toFixed(2)} < 4.5`);
    });

    it('has at least 4.5:1 contrast for --ink on --glass-popover in both themes', () => {
        const fg = extractLightDark(css, '--ink');
        const bg = extractLightDark(css, '--glass-popover');
        const lightRatio = contrastRatio(fg.light, bg.light);
        const darkRatio = contrastRatio(fg.dark, bg.dark);
        assert.ok(lightRatio >= 4.5, `light contrast ${lightRatio.toFixed(2)} < 4.5`);
        assert.ok(darkRatio >= 4.5, `dark contrast ${darkRatio.toFixed(2)} < 4.5`);
    });
});
