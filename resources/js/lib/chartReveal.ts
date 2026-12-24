export const REVEAL_DURATION_MS = 1100;
export const REVEAL_STAGGER_MS = 160;

export interface RevealState {
    revealKey: string;
    starts: Map<string, number>;
}

function assignStaggered(target: Map<string, number>, keys: readonly string[], nowMs: number): void {
    keys.forEach((key, index) => {
        target.set(key, nowMs + index * REVEAL_STAGGER_MS);
    });
}

/** Keys come in drawing order: each new line starts shortly after the one before it. */
export function updateRevealStarts(
    previous: RevealState | null,
    revealKey: string,
    keys: readonly string[],
    nowMs: number,
): RevealState {
    const starts = new Map<string, number>();

    if (!previous || previous.revealKey !== revealKey) {
        assignStaggered(starts, keys, nowMs);
        return { revealKey, starts };
    }

    const added: string[] = [];
    for (const key of keys) {
        const existing = previous.starts.get(key);
        if (existing !== undefined) {
            starts.set(key, existing);
        } else {
            added.push(key);
        }
    }
    assignStaggered(starts, added, nowMs);

    return { revealKey, starts };
}

export function lineRevealRaw(startMs: number, nowMs: number): number {
    const raw = (nowMs - startMs) / REVEAL_DURATION_MS;
    return Math.min(1, Math.max(0, raw));
}

export function lineRevealProgress(startMs: number, nowMs: number): number {
    const t = lineRevealRaw(startMs, nowMs);
    return 0.5 - 0.5 * Math.cos(Math.PI * t);
}

export function lineTipOpacity(raw: number): number {
    if (raw <= 0 || raw >= 1) {
        return 0;
    }
    return Math.min(1, (1 - raw) * 8);
}

export function endLabelOpacity(raw: number): number {
    if (raw <= 0.8) {
        return 0;
    }
    if (raw >= 1) {
        return 1;
    }
    return Math.min(1, (raw - 0.8) / 0.2);
}

export function isRevealActive(starts: ReadonlyMap<string, number>, nowMs: number): boolean {
    for (const startMs of starts.values()) {
        if (lineRevealRaw(startMs, nowMs) < 1) {
            return true;
        }
    }
    return false;
}
