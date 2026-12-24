/*
 * Every Motion duration, easing curve, and stagger lives here (ADR 0012).
 * CSS transitions keep their own tokens in resources/css/tokens.css.
 */

export const MOTION_DURATIONS = {
    popover: 0.18,
    chip: 0.2,
    enter: 0.32,
    count: 0.45,
    chartReveal: 0.7,
} as const;

export const MOTION_EASE = {
    enter: [0.2, 0.8, 0.2, 1],
    reveal: [0.3, 0.7, 0.2, 1],
    popover: [0.2, 0, 0, 1],
} satisfies Record<string, readonly [number, number, number, number]>;

export const MOTION_STAGGER = 0.05;

export function interpolateCount(from: number, to: number, progress: number): number {
    const clamped = Math.min(1, Math.max(0, progress));
    const eased = 1 - (1 - clamped) ** 3;
    return from + (to - from) * eased;
}
