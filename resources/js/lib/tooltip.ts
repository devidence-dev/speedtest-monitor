import type { SeriesColorToken, SeriesHue } from './dashboard.ts';

export const TOOLTIP_GAP = 16;

export interface TooltipPointInput {
    serverId: number;
    serverName?: string;
    hue: SeriesHue;
    colorToken: SeriesColorToken;
    label: string;
    shortLabel?: string;
    dashed: boolean;
    value: number | null;
}

export interface TooltipSecondary {
    label: string;
    value: number;
}

export interface TooltipColumn {
    key: string;
    label: string;
    colorToken: SeriesColorToken;
    dashed: boolean;
    value: number;
    secondary: TooltipSecondary | null;
}

export interface TooltipGroup {
    serverId: number;
    serverName?: string;
    columns: TooltipColumn[];
}

export interface TooltipContent {
    groups: TooltipGroup[];
}

export interface TooltipPlacement {
    left: number;
    /** False when the box fits neither beside the crosshair nor inside the chart width beside it. */
    beside: boolean;
}

interface GroupEntry {
    serverName?: string;
    columns: Map<SeriesHue, TooltipColumn>;
}

// Series definitions list each solid line before its dashed one, so a dashed line never precedes its solid.
function mergePoint(group: GroupEntry, point: TooltipPointInput, value: number): void {
    const column = group.columns.get(point.hue);
    if (!column) {
        group.columns.set(point.hue, {
            key: `${point.serverId}:${point.hue}`,
            label: point.label,
            colorToken: point.colorToken,
            dashed: point.dashed,
            value,
            secondary: null,
        });
        return;
    }

    if (point.dashed) {
        column.secondary = {
            label: point.shortLabel ?? point.label,
            value,
        };
    }
}

export function buildTooltip(points: readonly TooltipPointInput[]): TooltipContent | null {
    const groupsById = new Map<number, GroupEntry>();

    for (const point of points) {
        if (point.value === null || !Number.isFinite(point.value)) {
            continue;
        }
        let group = groupsById.get(point.serverId);
        if (!group) {
            group = { serverName: point.serverName, columns: new Map() };
            groupsById.set(point.serverId, group);
        } else if (!group.serverName && point.serverName) {
            group.serverName = point.serverName;
        }
        mergePoint(group, point, point.value);
    }

    const groups: TooltipGroup[] = [];
    for (const [serverId, group] of groupsById) {
        if (group.columns.size > 0) {
            groups.push({
                serverId,
                serverName: group.serverName,
                columns: [...group.columns.values()],
            });
        }
    }

    return groups.length > 0 ? { groups } : null;
}

export function placeTooltip(
    crosshairX: number,
    tooltipWidth: number,
    chartWidth: number,
    gap: number = TOOLTIP_GAP,
): TooltipPlacement {
    if (chartWidth <= 0) {
        return { left: 0, beside: false };
    }
    const maxLeft = Math.max(0, chartWidth - tooltipWidth);
    const spaceRight = chartWidth - crosshairX;
    const spaceLeft = crosshairX;
    const rawLeft = spaceLeft > spaceRight ? crosshairX - gap - tooltipWidth : crosshairX + gap;
    const fitsRight = crosshairX + gap + tooltipWidth <= chartWidth;
    const fitsLeft = crosshairX - gap - tooltipWidth >= 0;
    return {
        left: Math.min(maxLeft, Math.max(0, rawLeft)),
        beside: fitsRight || fitsLeft,
    };
}

/** The moment closest to a target. Averages have extra points at both ends of the range, which are not tests. */
function nearestTest(moments: readonly number[], targetMs: number, startMs: number, endMs: number): number | null {
    let nearest: number | null = null;
    for (const moment of moments) {
        if (moment === startMs || moment === endMs) {
            continue;
        }
        if (nearest === null || Math.abs(moment - targetMs) < Math.abs(nearest - targetMs)) {
            nearest = moment;
        }
    }
    return nearest;
}

/** The point of each line at the test closest to a target. A line without a value there has none. */
export function itemsAtNearestTest(
    lines: readonly (readonly { x: number; y: number | null }[])[],
    targetMs: number,
    startMs: number,
    endMs: number,
): { line: number; index: number }[] {
    const moments = lines.flatMap((points) => points.filter((point) => point.y !== null).map((point) => point.x));
    const moment = nearestTest(moments, targetMs, startMs, endMs);
    return lines.flatMap((points, line) => {
        const index = points.findIndex((point) => point.x === moment && point.y !== null);
        return index < 0 ? [] : [{ line, index }];
    });
}

export interface ChartTooltipState {
    x: number;
    chartWidth: number;
    plotTop: number;
    plotBottom: number;
    timestampMs: number;
    content: TooltipContent;
}

export function sameTooltipState(a: ChartTooltipState | null, b: ChartTooltipState | null): boolean {
    if (a === b) {
        return true;
    }
    if (!a || !b) {
        return false;
    }
    if (
        a.x !== b.x ||
        a.chartWidth !== b.chartWidth ||
        a.plotTop !== b.plotTop ||
        a.plotBottom !== b.plotBottom ||
        a.timestampMs !== b.timestampMs
    ) {
        return false;
    }
    return JSON.stringify(a.content) === JSON.stringify(b.content);
}
