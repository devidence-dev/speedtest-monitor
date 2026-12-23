export interface EndLabelInput {
    key: string;
    text: string;
    targetY: number;
}

export interface PlacedLabel extends EndLabelInput {
    y: number;
}

export const MIN_LABEL_GAP = 14;

/** Spreads end-of-line labels vertically so they stay at least minGap px apart and inside [top, bottom]. */
export function placeEndLabels(
    items: readonly EndLabelInput[],
    top: number,
    bottom: number,
    minGap = MIN_LABEL_GAP,
): PlacedLabel[] {
    if (items.length === 0) {
        return [];
    }

    const sorted = [...items].sort((a, b) => a.targetY - b.targetY);
    const span = bottom - top;

    if (sorted.length === 1) {
        const y = Math.min(Math.max(sorted[0].targetY, top), bottom);
        return [{ ...sorted[0], y }];
    }

    if ((sorted.length - 1) * minGap > span) {
        const step = span / (sorted.length - 1);
        return sorted.map((item, index) => ({
            ...item,
            y: top + index * step,
        }));
    }

    const ys = sorted.map((item) => Math.min(Math.max(item.targetY, top), bottom));
    for (let i = 1; i < ys.length; i++) {
        if (ys[i] < ys[i - 1] + minGap) {
            ys[i] = ys[i - 1] + minGap;
        }
    }

    const last = ys.length - 1;
    if (ys[last] > bottom) {
        ys[last] = bottom;
        for (let i = last - 1; i >= 0; i--) {
            if (ys[i] > ys[i + 1] - minGap) {
                ys[i] = ys[i + 1] - minGap;
            }
        }
    }

    return sorted.map((item, index) => ({
        ...item,
        y: ys[index],
    }));
}
