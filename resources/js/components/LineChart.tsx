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
} from 'chart.js';
import { useEffect, useRef } from 'react';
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
}

interface LineDatasetMeta {
    endLabel?: string;
    tooltipTitle?: string;
}

const MIN_WIDTH_FOR_END_LABELS = 480;
const MAX_END_LABEL_WIDTH = 110;
const END_LABEL_GAP = 8;

function readToken(token: string): string {
    return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
}

function labelFont(): string {
    const size = readToken('--size-caption');
    const family = readToken('--font-ui');
    return `${size} ${family}`;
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
        const text = metaByIndex[index]?.endLabel;
        if (!text) {
            return;
        }
        const targetY = lastVisibleY(dataset.data as XYPoint[], chart.getDatasetMeta(index).data);
        if (targetY !== null) {
            candidates.push({ key: String(index), text, targetY });
        }
    });
    return candidates;
}

function createEndLabelsPlugin(metaByIndex: readonly LineDatasetMeta[]): Plugin<'line'> {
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
        borderWidth: 2,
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
}: Readonly<LineChartProps>) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');
        if (!canvas || !context) {
            return;
        }

        let chart: Chart<'line', XYPoint[]> | null = null;
        let lastWidth = canvas.parentElement?.clientWidth ?? canvas.clientWidth;

        const draw = () => {
            chart?.destroy();
            const width = canvas.parentElement?.clientWidth ?? canvas.clientWidth;
            lastWidth = width;
            const datasets = lines.map(buildDataset);
            const metaByIndex: LineDatasetMeta[] = lines.map((line) => ({
                endLabel: line.endLabel,
                tooltipTitle: line.tooltipTitle,
            }));
            const rightPadding = measureRightPadding(context, lines, width);

            chart = new Chart(canvas, {
                type: 'line',
                plugins: [crosshairPlugin, createEndLabelsPlugin(metaByIndex)],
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
            media.removeEventListener('change', draw);
            window.removeEventListener(THEME_CHANGE_EVENT, draw);
            observer?.disconnect();
            chart?.destroy();
        };
    }, [lines, startMs, endMs, ticks, formatValue, formatTick, formatTooltipTitle]);

    return (
        <div className="chart-plot">
            <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
        </div>
    );
}
