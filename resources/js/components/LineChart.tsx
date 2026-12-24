import {
    Chart,
    type ChartDataset,
    type ChartOptions,
    LinearScale,
    LineController,
    LineElement,
    type Plugin,
    PointElement,
    Tooltip,
    type TooltipOptions,
} from 'chart.js';
import { useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import {
    endLabelOpacity,
    isRevealActive,
    lineRevealProgress,
    lineRevealRaw,
    lineTipOpacity,
    type RevealState,
    updateRevealStarts,
} from '../lib/chartReveal';
import type { ChartLine, XYPoint } from '../lib/dashboard';
import { placeEndLabels } from '../lib/labels';
import { THEME_CHANGE_EVENT } from '../lib/theme';

Chart.register(LineController, LineElement, PointElement, LinearScale, Tooltip);

export interface LineChartProps {
    lines: readonly ChartLine[];
    startMs: number;
    endMs: number;
    ticks: readonly number[];
    formatValue: (value: number) => string;
    formatTick: (ms: number) => string;
    formatTooltipTitle: (ms: number) => string;
    ariaLabel: string;
    revealKey?: string;
}

interface LineDatasetMeta {
    key: string;
    isAverage: boolean;
    endLabel?: string;
    tooltipTitle?: string;
}

const MIN_WIDTH_FOR_END_LABELS = 480;
const MAX_END_LABEL_WIDTH = 110;
const END_LABEL_GAP = 8;
const AVERAGE_LINE_ALPHA = 0.55;
const REVEAL_CLIP_PAD = 8;
const TIP_RADIUS = 4.5;
const TIP_HALO_RADIUS = 8.5;

interface InterpolatedPoint {
    x: number;
    y: number;
}

interface InterpolatableLine {
    interpolate?: (point: { x: number }, property: 'x') => InterpolatedPoint | InterpolatedPoint[] | false | undefined;
}

interface LineRevealTiming {
    raw: number;
    progress: number;
}

function readToken(token: string): string {
    return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
}

// Canvas text takes pixels, so the rem token is scaled by the root font size.
function captionPx(): number {
    const rootPx = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    return Number.parseFloat(readToken('--size-caption')) * rootPx;
}

function labelFont(): string {
    return `${captionPx()}px ${readToken('--font-ui')}`;
}

function tooltipStyle(): Partial<TooltipOptions<'line'>> {
    return {
        backgroundColor: readToken('--glass-popover'),
        titleColor: readToken('--ink'),
        bodyColor: readToken('--ink'),
        borderColor: readToken('--rim'),
        borderWidth: 1,
        cornerRadius: Number.parseFloat(readToken('--radius-control')),
        multiKeyBackground: 'transparent',
    };
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) {
        return text;
    }
    const ellipsis = '…';
    let trimmed = text;
    while (trimmed.length > 0 && ctx.measureText(`${trimmed}${ellipsis}`).width > maxWidth) {
        trimmed = trimmed.slice(0, -1);
    }
    return trimmed.length > 0 ? `${trimmed}${ellipsis}` : ellipsis;
}

function measureRightPadding(ctx: CanvasRenderingContext2D, lines: readonly ChartLine[], chartWidth: number): number {
    if (chartWidth < MIN_WIDTH_FOR_END_LABELS) {
        return 0;
    }
    const labels = lines.map((line) => line.endLabel).filter((text): text is string => Boolean(text));
    if (labels.length === 0) {
        return 0;
    }
    ctx.save();
    ctx.font = labelFont();
    let maxWidth = 0;
    for (const text of labels) {
        const width = Math.ceil(ctx.measureText(text).width) + END_LABEL_GAP;
        if (width > maxWidth) {
            maxWidth = width;
        }
    }
    ctx.restore();
    return Math.min(maxWidth, MAX_END_LABEL_WIDTH);
}

const crosshairPlugin: Plugin<'line'> = {
    id: 'crosshair',
    afterDraw(chart) {
        const active = chart.tooltip?.getActiveElements?.()[0];
        if (!active) {
            return;
        }
        const { ctx, chartArea } = chart;
        ctx.save();
        ctx.strokeStyle = readToken('--ink-soft');
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.moveTo(active.element.x, chartArea.top);
        ctx.lineTo(active.element.x, chartArea.bottom);
        ctx.stroke();
        ctx.restore();
    },
};

function lastVisibleY(data: readonly XYPoint[], elements: readonly { y: number }[]): number | null {
    for (let pointIndex = data.length - 1; pointIndex >= 0; pointIndex--) {
        const y = data[pointIndex]?.y;
        if (y === null || y === undefined) {
            continue;
        }
        const element = elements[pointIndex];
        return element && Number.isFinite(element.y) ? element.y : null;
    }
    return null;
}

function collectEndLabels(
    chart: Chart<'line'>,
    metaByIndex: readonly LineDatasetMeta[],
): { key: string; text: string; targetY: number }[] {
    const candidates: { key: string; text: string; targetY: number }[] = [];
    chart.data.datasets.forEach((dataset, index) => {
        const meta = metaByIndex[index];
        const text = meta?.endLabel;
        if (!text || !meta) {
            return;
        }
        const targetY = lastVisibleY(dataset.data as XYPoint[], chart.getDatasetMeta(index).data);
        if (targetY !== null) {
            candidates.push({ key: meta.key, text, targetY });
        }
    });
    return candidates;
}

function drawRevealTip(
    ctx: CanvasRenderingContext2D,
    chart: Chart<'line'>,
    datasetIndex: number,
    clipX: number,
    raw: number,
): void {
    const opacity = lineTipOpacity(raw);
    if (opacity <= 0) {
        return;
    }

    const lineElement = chart.getDatasetMeta(datasetIndex).dataset as unknown as InterpolatableLine | null;
    const interpolated = lineElement?.interpolate?.({ x: clipX }, 'x');
    if (!interpolated || Array.isArray(interpolated)) {
        return;
    }
    if (!Number.isFinite(interpolated.x) || !Number.isFinite(interpolated.y)) {
        return;
    }

    const color = chart.data.datasets[datasetIndex]?.borderColor;
    if (typeof color !== 'string' || color === '') {
        return;
    }

    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = opacity * 0.28;
    ctx.beginPath();
    ctx.arc(interpolated.x, interpolated.y, TIP_HALO_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = opacity;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(interpolated.x, interpolated.y, TIP_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function createRevealPlugin(
    metaByIndex: readonly LineDatasetMeta[],
    getTiming: (key: string) => LineRevealTiming,
): Plugin<'line'> {
    return {
        id: 'lineReveal',
        beforeDatasetDraw(chart, args) {
            const meta = metaByIndex[args.index];
            if (!meta) {
                return;
            }
            const { raw, progress } = getTiming(meta.key);
            if (raw <= 0) {
                return false;
            }
            const { ctx, chartArea } = chart;
            const width = chartArea.right - chartArea.left;
            const clipLeft = chartArea.left - REVEAL_CLIP_PAD;
            const clipTop = chartArea.top - REVEAL_CLIP_PAD;
            const clipHeight = chartArea.bottom - chartArea.top + REVEAL_CLIP_PAD * 2;
            const clipWidth = raw >= 1 ? width + REVEAL_CLIP_PAD * 2 : progress * width + REVEAL_CLIP_PAD;

            ctx.save();
            if (meta.isAverage) {
                ctx.globalAlpha *= AVERAGE_LINE_ALPHA;
            }
            ctx.beginPath();
            ctx.rect(clipLeft, clipTop, clipWidth, clipHeight);
            ctx.clip();
        },
        afterDatasetDraw(chart, args) {
            const meta = metaByIndex[args.index];
            if (!meta) {
                return;
            }
            chart.ctx.restore();
            if (meta.isAverage) {
                return;
            }
            const { raw, progress } = getTiming(meta.key);
            if (raw > 0 && raw < 1) {
                const clipX = chart.chartArea.left + progress * (chart.chartArea.right - chart.chartArea.left);
                drawRevealTip(chart.ctx, chart, args.index, clipX, raw);
            }
        },
    };
}

function createEndLabelsPlugin(
    metaByIndex: readonly LineDatasetMeta[],
    getTiming: (key: string) => LineRevealTiming,
): Plugin<'line'> {
    return {
        id: 'endLabels',
        afterDraw(chart) {
            if (chart.width < MIN_WIDTH_FOR_END_LABELS) {
                return;
            }
            const { ctx, chartArea } = chart;
            const maxTextWidth = Math.max(0, chart.width - chartArea.right - END_LABEL_GAP);
            if (maxTextWidth <= 0) {
                return;
            }

            const candidates = collectEndLabels(chart, metaByIndex);
            if (candidates.length === 0) {
                return;
            }

            const placed = placeEndLabels(candidates, chartArea.top, chartArea.bottom);
            ctx.save();
            ctx.font = labelFont();
            ctx.fillStyle = readToken('--ink-soft');
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            const x = chartArea.right + END_LABEL_GAP;
            for (const item of placed) {
                const alpha = endLabelOpacity(getTiming(item.key).raw);
                if (alpha <= 0) {
                    continue;
                }
                ctx.globalAlpha = alpha;
                ctx.fillText(truncateText(ctx, item.text, maxTextWidth), x, item.y);
            }
            ctx.restore();
        },
    };
}

function buildDataset(line: ChartLine): ChartDataset<'line', XYPoint[]> {
    const color = readToken(line.colorToken);

    return {
        label: line.label,
        data: line.points,
        borderColor: color,
        backgroundColor: color,
        borderWidth: line.isAverage ? 1.5 : 2,
        borderDash: line.dashed ? [5, 5] : [],
        pointRadius: line.showPoints ? 3 : 0,
        pointHoverRadius: line.showHoverPoint ? 5 : 0,
        cubicInterpolationMode: 'monotone',
        clip: 8,
        spanGaps: false,
    };
}

interface ChartOptionsInput {
    startMs: number;
    endMs: number;
    ticks: readonly number[];
    rightPadding: number;
    metaByIndex: readonly LineDatasetMeta[];
    formatValue: (value: number) => string;
    formatTick: (ms: number) => string;
    formatTooltipTitle: (ms: number) => string;
}

function buildOptions({
    startMs,
    endMs,
    ticks,
    rightPadding,
    metaByIndex,
    formatValue,
    formatTick,
    formatTooltipTitle,
}: Readonly<ChartOptionsInput>): ChartOptions<'line'> {
    const inkSoft = readToken('--ink-soft');
    const hairline = readToken('--hairline');

    return {
        animation: false,
        maintainAspectRatio: false,
        font: {
            family: readToken('--font-ui'),
            size: captionPx(),
        },
        layout: {
            padding: {
                right: rightPadding,
            },
        },
        interaction: {
            // Not 'index': averages have extra end points, so equal indexes are different moments.
            mode: 'nearest',
            axis: 'x',
            intersect: false,
        },
        plugins: {
            tooltip: {
                ...tooltipStyle(),
                callbacks: {
                    title(items) {
                        const first = items[0];
                        const x = first?.parsed.x;
                        if (typeof x !== 'number') {
                            return '';
                        }
                        const base = formatTooltipTitle(x);
                        const suffix = metaByIndex[first.datasetIndex]?.tooltipTitle;
                        return suffix ? `${base}, ${suffix}` : base;
                    },
                    label(item) {
                        const y = item.parsed.y;
                        if (typeof y !== 'number') {
                            return '';
                        }
                        const titles = new Set(
                            item.chart.tooltip?.dataPoints?.map((dp) => metaByIndex[dp.datasetIndex]?.tooltipTitle),
                        );
                        const showRowOwner = titles.size > 1;
                        const owner = showRowOwner ? metaByIndex[item.datasetIndex]?.tooltipTitle : undefined;
                        const label = item.dataset.label ?? '';
                        return owner ? ` ${formatValue(y)}  ${label} (${owner})` : ` ${formatValue(y)}  ${label}`;
                    },
                },
            },
        },
        scales: {
            x: {
                type: 'linear',
                min: startMs,
                max: endMs,
                border: { display: false },
                grid: { display: false },
                afterBuildTicks(axis) {
                    axis.ticks = ticks.map((value) => ({ value }));
                },
                ticks: {
                    color: inkSoft,
                    maxRotation: 0,
                    callback(value) {
                        return formatTick(Number(value));
                    },
                },
            },
            y: {
                beginAtZero: true,
                border: { display: false },
                grid: { color: hairline },
                ticks: {
                    color: inkSoft,
                    maxTicksLimit: 6,
                },
            },
        },
    };
}

export function LineChart({
    lines,
    startMs,
    endMs,
    ticks,
    formatValue,
    formatTick,
    formatTooltipTitle,
    ariaLabel,
    revealKey = '',
}: Readonly<LineChartProps>) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const revealRef = useRef<RevealState | null>(null);
    const reduceMotion = useReducedMotion() ?? false;

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');
        if (!canvas || !context) {
            return;
        }

        let chart: Chart<'line', XYPoint[]> | null = null;
        let frameId: number | null = null;
        let lastWidth = canvas.parentElement?.clientWidth ?? canvas.clientWidth;

        const drawingOrder = [...lines.filter((line) => !line.isAverage), ...lines.filter((line) => line.isAverage)];
        const keys = drawingOrder.map((line) => line.key);
        const revealState = updateRevealStarts(revealRef.current, revealKey, keys, performance.now());
        revealRef.current = revealState;

        const getTiming = (key: string): LineRevealTiming => {
            if (reduceMotion) {
                return { raw: 1, progress: 1 };
            }
            const startedAt = revealRef.current?.starts.get(key);
            if (startedAt === undefined) {
                return { raw: 1, progress: 1 };
            }
            const now = performance.now();
            return {
                raw: lineRevealRaw(startedAt, now),
                progress: lineRevealProgress(startedAt, now),
            };
        };

        const cancelLoop = () => {
            if (frameId !== null) {
                cancelAnimationFrame(frameId);
                frameId = null;
            }
        };

        const scheduleLoop = () => {
            if (reduceMotion || !revealRef.current || !isRevealActive(revealRef.current.starts, performance.now())) {
                return;
            }
            const tick = () => {
                frameId = null;
                if (!chart || !revealRef.current) {
                    return;
                }
                // Paint the frame after the reveal ends so the final picture is complete.
                const active = isRevealActive(revealRef.current.starts, performance.now());
                chart.draw();
                if (active) {
                    frameId = requestAnimationFrame(tick);
                }
            };
            frameId = requestAnimationFrame(tick);
        };

        const draw = () => {
            cancelLoop();
            chart?.destroy();
            const width = canvas.parentElement?.clientWidth ?? canvas.clientWidth;
            lastWidth = width;
            const datasets = lines.map(buildDataset);
            const metaByIndex: LineDatasetMeta[] = lines.map((line) => ({
                key: line.key,
                isAverage: Boolean(line.isAverage),
                endLabel: line.endLabel,
                tooltipTitle: line.tooltipTitle,
            }));
            const rightPadding = measureRightPadding(context, lines, width);

            chart = new Chart(canvas, {
                type: 'line',
                plugins: [
                    crosshairPlugin,
                    createRevealPlugin(metaByIndex, getTiming),
                    createEndLabelsPlugin(metaByIndex, getTiming),
                ],
                data: { datasets },
                options: buildOptions({
                    startMs,
                    endMs,
                    ticks,
                    rightPadding,
                    metaByIndex,
                    formatValue,
                    formatTick,
                    formatTooltipTitle,
                }),
            });

            scheduleLoop();
        };

        draw();

        const media = window.matchMedia('(prefers-color-scheme: dark)');
        media.addEventListener('change', draw);
        window.addEventListener(THEME_CHANGE_EVENT, draw);

        const observer =
            typeof ResizeObserver === 'undefined'
                ? null
                : new ResizeObserver(() => {
                      const nextWidth = canvas.parentElement?.clientWidth ?? canvas.clientWidth;
                      const crossedThreshold =
                          lastWidth < MIN_WIDTH_FOR_END_LABELS !== nextWidth < MIN_WIDTH_FOR_END_LABELS;
                      if (crossedThreshold) {
                          draw();
                      } else {
                          lastWidth = nextWidth;
                      }
                  });
        if (observer && canvas.parentElement) {
            observer.observe(canvas.parentElement);
        }

        return () => {
            cancelLoop();
            media.removeEventListener('change', draw);
            window.removeEventListener(THEME_CHANGE_EVENT, draw);
            observer?.disconnect();
            chart?.destroy();
        };
    }, [lines, startMs, endMs, ticks, formatValue, formatTick, formatTooltipTitle, revealKey, reduceMotion]);

    return (
        <div className="chart-plot">
            <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
        </div>
    );
}
