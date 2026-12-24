import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

const TOKENS_PATH = resolve(import.meta.dirname, '../../css/tokens.css');

type Rgba = [number, number, number, number];
type Theme = 'light' | 'dark';

function extractLightDark(css: string, token: string): { light: string; dark: string } {
    const pattern = new RegExp(`${token}\\s*:\\s*light-dark\\(\\s*([^,]+?)\\s*,\\s*([^;]+?)\\s*\\)\\s*;`);
    const match = css.match(pattern);
    assert.ok(match, `token ${token} with light-dark() not found in tokens.css`);
    return { light: match[1].trim(), dark: match[2].trim() };
}

function extractColor(css: string, token: string): string {
    const pattern = new RegExp(`${token}\\s*:\\s*([^;]+?)\\s*;`);
    const match = css.match(pattern);
    assert.ok(match, `token ${token} not found in tokens.css`);
    return match[1].trim();
}

function parseColor(value: string): Rgba {
    const hexMatch = value.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
    if (hexMatch) {
        const hex = hexMatch[1];
        if (hex.length === 3) {
            return [
                Number.parseInt(hex[0] + hex[0], 16),
                Number.parseInt(hex[1] + hex[1], 16),
                Number.parseInt(hex[2] + hex[2], 16),
                1,
            ];
        }
        return [
            Number.parseInt(hex.slice(0, 2), 16),
            Number.parseInt(hex.slice(2, 4), 16),
            Number.parseInt(hex.slice(4, 6), 16),
            1,
        ];
    }

    const rgbMatch = value.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)(?:\s*\/\s*([\d.]+))?\s*\)$/);
    assert.ok(rgbMatch, `expected hex or rgb color, got ${value}`);
    return [
        Number.parseInt(rgbMatch[1], 10),
        Number.parseInt(rgbMatch[2], 10),
        Number.parseInt(rgbMatch[3], 10),
        rgbMatch[4] === undefined ? 1 : Number.parseFloat(rgbMatch[4]),
    ];
}

function withAlpha([r, g, b]: Rgba, alpha: number): Rgba {
    return [r, g, b, alpha];
}

function composite(fg: Rgba, bg: Rgba): Rgba {
    const alpha = fg[3];
    const inv = 1 - alpha;
    return [fg[0] * alpha + bg[0] * inv, fg[1] * alpha + bg[1] * inv, fg[2] * alpha + bg[2] * inv, 1];
}

function mixSrgb(a: Rgba, b: Rgba, weightA: number): Rgba {
    const w = weightA;
    const inv = 1 - w;
    return [a[0] * w + b[0] * inv, a[1] * w + b[1] * inv, a[2] * w + b[2] * inv, 1];
}

function relativeLuminance([r, g, b]: Rgba): number {
    const toLinear = (channel: number) => {
        const s = channel / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(fg: Rgba, bg: Rgba): number {
    const l1 = relativeLuminance(fg);
    const l2 = relativeLuminance(bg);
    const [lighter, darker] = l1 >= l2 ? [l1, l2] : [l2, l1];
    return (lighter + 0.05) / (darker + 0.05);
}

function extractLightBandColors(css: string): { palest: Rgba; deepest: Rgba } {
    const light = (token: string) => parseColor(extractLightDark(css, token).light);
    return { palest: light('--ground'), deepest: composite(light('--band-deep'), light('--ground-edge')) };
}

function themeBackdrops(css: string, theme: Theme): Array<{ label: string; color: Rgba }> {
    const ground = parseColor(extractLightDark(css, '--ground')[theme]);
    const hueTokens = ['--light-hue-1', '--light-hue-2', '--light-hue-3'] as const;
    const lightAlpha = theme === 'light' ? 0.6 : 0.38;

    let baseGrounds: Array<{ label: string; color: Rgba }>;
    if (theme === 'light') {
        const bands = extractLightBandColors(css);
        baseGrounds = [
            { label: 'light palest band', color: bands.palest },
            { label: 'light deepest band', color: bands.deepest },
        ];
    } else {
        baseGrounds = [
            { label: 'dark deepest ground', color: ground },
            {
                label: 'dark palest glow',
                color: composite(parseColor(extractLightDark(css, '--glow-blue').dark), ground),
            },
        ];
    }

    const results: Array<{ label: string; color: Rgba }> = [...baseGrounds];
    for (const base of baseGrounds) {
        for (const hueToken of hueTokens) {
            const hue = parseColor(extractLightDark(css, hueToken)[theme]);
            results.push({
                label: `${base.label} + ${hueToken}`,
                color: composite(withAlpha(hue, lightAlpha), base.color),
            });
        }
    }
    return results;
}

function themeContrastFailures(css: string, theme: Theme): string[] {
    const primaryInk = parseColor(extractColor(css, '--primary-ink'));
    const lightInkMix = parseColor(extractColor(css, '--toggle-light-ink-mix'));
    const lightToggleBase = parseColor(extractColor(css, '--toggle-light-base'));
    const ink = parseColor(extractLightDark(css, '--ink')[theme]);
    const inkSoft = parseColor(extractLightDark(css, '--ink-soft')[theme]);
    const inkGround = parseColor(extractLightDark(css, '--ink-ground')[theme]);
    const primaryHover = parseColor(extractLightDark(css, '--primary-hover')[theme]);
    const panel = parseColor(extractLightDark(css, '--glass-panel')[theme]);
    const popover = parseColor(extractLightDark(css, '--glass-popover')[theme]);
    const well = parseColor(extractLightDark(css, '--glass-well')[theme]);
    const primary = parseColor(extractLightDark(css, '--primary')[theme]);
    const success = parseColor(extractLightDark(css, '--success')[theme]);
    const danger = parseColor(extractLightDark(css, '--danger')[theme]);
    const glassDanger = parseColor(extractLightDark(css, '--glass-danger')[theme]);
    const dangerFill = parseColor(extractLightDark(css, '--danger-fill')[theme]);
    const dangerFillHover = parseColor(extractLightDark(css, '--danger-fill-hover')[theme]);
    const dangerQuiet = parseColor(extractLightDark(css, '--danger-quiet')[theme]);
    const statusOn = parseColor(extractLightDark(css, '--status-on')[theme]);

    const failures: string[] = [];

    for (const backdrop of themeBackdrops(css, theme)) {
        const panelBg = composite(panel, backdrop.color);
        const popoverBg = composite(popover, backdrop.color);
        const wellBg = composite(well, panelBg);
        const primaryBg = composite(primary, panelBg);
        const dangerNoticeBg = composite(glassDanger, panelBg);
        const dangerQuietBg = composite(dangerQuiet, panelBg);
        const dangerFillBg = composite(dangerFill, panelBg);
        const dangerFillHoverBg = composite(dangerFillHover, panelBg);
        const chip =
            theme === 'light'
                ? {
                      fg: mixSrgb(statusOn, lightInkMix, 0.74),
                      bg: composite(composite(withAlpha(statusOn, 0.13), lightToggleBase), backdrop.color),
                  }
                : { fg: ink, bg: composite(withAlpha(statusOn, 0.2), backdrop.color) };

        const checks: Array<{ name: string; fg: Rgba; bg: Rgba }> = [
            { name: `--ink on panel (${backdrop.label})`, fg: ink, bg: panelBg },
            { name: `--ink-soft on panel (${backdrop.label})`, fg: inkSoft, bg: panelBg },
            { name: `--ink on popover (${backdrop.label})`, fg: ink, bg: popoverBg },
            { name: `--ink-soft on popover (${backdrop.label})`, fg: inkSoft, bg: popoverBg },
            { name: `--ink on well (${backdrop.label})`, fg: ink, bg: wellBg },
            { name: `--ink-soft on well (${backdrop.label})`, fg: inkSoft, bg: wellBg },
            { name: `primary label (${backdrop.label})`, fg: primaryInk, bg: primaryBg },
            { name: `--ink-ground (${backdrop.label})`, fg: inkGround, bg: backdrop.color },
            {
                name: `primary label under the pointer (${backdrop.label})`,
                fg: primaryInk,
                bg: composite(primaryHover, panelBg),
            },
            { name: `--success on panel (${backdrop.label})`, fg: success, bg: panelBg },
            { name: `--danger on --glass-danger (${backdrop.label})`, fg: danger, bg: dangerNoticeBg },
            { name: `--danger on quiet button (${backdrop.label})`, fg: danger, bg: dangerQuietBg },
            { name: `danger solid label (${backdrop.label})`, fg: primaryInk, bg: dangerFillBg },
            {
                name: `danger solid label under the pointer (${backdrop.label})`,
                fg: primaryInk,
                bg: dangerFillHoverBg,
            },
            { name: `server chip (${backdrop.label})`, fg: chip.fg, bg: chip.bg },
        ];

        for (const check of checks) {
            const ratio = contrastRatio(check.fg, check.bg);
            if (ratio < 4.5) {
                failures.push(`${theme} ${check.name}: ${ratio.toFixed(2)} < 4.5`);
            }
        }
    }

    return failures;
}

describe('tokens.css contrast and definitions', () => {
    const css = readFileSync(TOKENS_PATH, 'utf8');

    it('defines required glass, rim, status, light hue, primary, and danger tokens', () => {
        for (const token of [
            '--glass-popover',
            '--glass-well',
            '--glass-hover',
            '--success',
            '--glass-danger',
            '--danger-fill',
            '--danger-fill-hover',
            '--danger-quiet',
            '--danger-rim',
            '--danger-edge',
            '--danger-glow',
            '--danger-drop',
            '--status-on',
            '--ctl-edge',
            '--ctl-top',
            '--ctl-bottom',
            '--ctl-gloss',
            '--silver',
            '--light-hue-1',
            '--light-hue-2',
            '--light-hue-3',
            '--primary',
            '--primary-hover',
            '--primary-off',
        ]) {
            extractLightDark(css, token);
        }
        extractColor(css, '--shadow-danger');
        extractColor(css, '--shadow-danger-active');
    });

    it('has at least 4.5:1 contrast for ink, soft ink, primary, danger, success, and chips across grounds and lights', () => {
        const failures = [...themeContrastFailures(css, 'light'), ...themeContrastFailures(css, 'dark')];
        assert.deepEqual(failures, [], failures.join('\n'));
    });

    it('has at least 3:1 contrast for the first two tones of each series on panel', () => {
        const seriesTokens = [
            '--series-download-1',
            '--series-download-2',
            '--series-upload-1',
            '--series-upload-2',
            '--series-ping-1',
            '--series-ping-2',
        ] as const;

        const failures: string[] = [];

        for (const theme of ['light', 'dark'] as const) {
            const panel = parseColor(extractLightDark(css, '--glass-panel')[theme]);
            for (const backdrop of themeBackdrops(css, theme)) {
                const panelBg = composite(panel, backdrop.color);
                for (const token of seriesTokens) {
                    const color = parseColor(extractLightDark(css, token)[theme]);
                    const ratio = contrastRatio(color, panelBg);
                    if (ratio < 3.0) {
                        failures.push(`${theme} ${token} on panel (${backdrop.label}): ${ratio.toFixed(2)} < 3.0`);
                    }
                }
            }
        }

        assert.deepEqual(failures, [], failures.join('\n'));
    });
});
