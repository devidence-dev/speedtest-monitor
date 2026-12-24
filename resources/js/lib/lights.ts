export const LIGHT_HUES = ['--light-hue-1', '--light-hue-2', '--light-hue-3'] as const;

export type LightHue = (typeof LIGHT_HUES)[number];

export interface LightSpot {
    row: number;
    col: number;
    hue: LightHue;
    x: number;
    y: number;
    size: number;
    lightAlpha: number;
    darkAlpha: number;
}

const ROWS = 4;
const COLS = 3;
const SKIP_CHANCE = 0.3;
const MIN_SIZE_PX = 130;
const SIZE_SPAN_PX = 130;
const DARK_MIN = 0.2;
const DARK_SPAN = 0.18;
const LIGHT_MIN = 0.36;
const LIGHT_SPAN = 0.24;

function cryptoRandom(): number {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return buffer[0] / 2 ** 32;
}

/** Places at most one soft light in each cell of a 3 by 4 grid so they never pile up. */
export function generateLights(random: () => number = cryptoRandom): LightSpot[] {
    const lights: LightSpot[] = [];
    let lastIndex = -1;

    for (let row = 0; row < ROWS; row += 1) {
        for (let col = 0; col < COLS; col += 1) {
            if (random() < SKIP_CHANCE) {
                continue;
            }
            const pick = (lastIndex + 1 + Math.floor(random() * (LIGHT_HUES.length - 1))) % LIGHT_HUES.length;
            const x = (col + 0.05 + random() * 0.9) * (100 / COLS);
            const y = (row + 0.1 + random() * 0.8) * (100 / ROWS);
            const size = MIN_SIZE_PX + random() * SIZE_SPAN_PX;
            const darkAlpha = DARK_MIN + random() * DARK_SPAN;
            const lightAlpha = LIGHT_MIN + random() * LIGHT_SPAN;
            lastIndex = pick;

            lights.push({
                row,
                col,
                hue: LIGHT_HUES[pick],
                x: Math.min(100, Math.max(0, x)),
                y: Math.min(100, Math.max(0, y)),
                size: Math.min(MIN_SIZE_PX + SIZE_SPAN_PX, Math.max(MIN_SIZE_PX, size)),
                lightAlpha: Math.min(LIGHT_MIN + LIGHT_SPAN, Math.max(LIGHT_MIN, lightAlpha)),
                darkAlpha: Math.min(DARK_MIN + DARK_SPAN, Math.max(DARK_MIN, darkAlpha)),
            });
        }
    }

    return lights;
}

function mixStop(hue: LightHue, lightAlpha: number, darkAlpha: number, part: number): string {
    const lightPct = (lightAlpha * part * 100).toFixed(1);
    const darkPct = (darkAlpha * part * 100).toFixed(1);
    return `light-dark(color-mix(in srgb, var(${hue}) ${lightPct}%, transparent), color-mix(in srgb, var(${hue}) ${darkPct}%, transparent))`;
}

export function lightsBackground(lights: readonly LightSpot[]): string {
    return lights
        .map((light) => {
            const x = light.x.toFixed(1);
            const y = light.y.toFixed(1);
            const size = light.size.toFixed(0);
            const core = mixStop(light.hue, light.lightAlpha, light.darkAlpha, 1);
            const mid = mixStop(light.hue, light.lightAlpha, light.darkAlpha, 0.55);
            const edge = mixStop(light.hue, light.lightAlpha, light.darkAlpha, 0.16);
            return `radial-gradient(circle min(${size}px, 42vw) at ${x}% ${y}%, ${core}, ${mid} 35%, ${edge} 70%, transparent)`;
        })
        .join(', ');
}
