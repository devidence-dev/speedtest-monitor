/*
 * Every Motion duration, easing curve, and stagger lives here (ADR 0012).
 * CSS transitions keep their own tokens in resources/css/tokens.css.
 */

export const MOTION_DURATIONS = {
    popover: 0.18,
    chip: 0.2,
    enter: 0.32,
    count: 0.45,
} as const;

export const MOTION_EASE = {
    enter: [0.2, 0.8, 0.2, 1],
    popover: [0.2, 0, 0, 1],
} satisfies Record<string, readonly [number, number, number, number]>;

export const MOTION_STAGGER = 0.05;

export function interpolateCount(from: number, to: number, progress: number): number {
    const clamped = Math.min(1, Math.max(0, progress));
    const eased = 1 - (1 - clamped) ** 3;
    return from + (to - from) * eased;
}

export interface PresenceOffset {
    y: number;
    scale?: number;
}

export interface PresenceMotionOptions {
    enter: PresenceOffset;
    leave: PresenceOffset;
    duration: number;
    ease: [number, number, number, number];
}

function offset({ y, scale }: Readonly<PresenceOffset>): PresenceOffset {
    return scale === undefined ? { y } : { y, scale };
}

/** Enter and leave props for a Motion presence element, still when the device asks for less motion. */
export function presenceMotion(
    reduceMotion: boolean,
    { enter, leave, duration, ease }: Readonly<PresenceMotionOptions>,
) {
    return {
        initial: reduceMotion ? false : { opacity: 0, ...offset(enter) },
        animate: { opacity: 1, y: 0, ...(enter.scale === undefined ? {} : { scale: 1 }) },
        exit: reduceMotion ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, ...offset(leave) },
        transition: reduceMotion ? { duration: 0 } : { duration, ease },
    };
}
