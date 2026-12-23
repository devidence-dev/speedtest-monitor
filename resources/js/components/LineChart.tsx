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
import type { SeriesColorToken } from '../lib/dashboard';

Chart.register(LineController, LineElement, PointElement, LinearScale, Tooltip);

export interface LineChartSeries {
    key: string;
    label: string;
    colorToken: SeriesColorToken;
    dashed: boolean;
    isAverage?: boolean;
    values: readonly (number | null)[];
}

export interface LineChartProps {
    times: readonly number[];
    series: readonly LineChartSeries[];
    startMs: number;
    endMs: number;
    ticks: readonly number[];
    formatValue: (value: number) => string;
    formatTick: (ms: number) => string;
    formatTooltipTitle: (ms: number) => string;
    ariaLabel: string;
}

interface XYPoint {
    x: number;
    y: number | null;
}

function readToken(token: string): string {
    return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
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

function buildAveragePoints(
    times: readonly number[],
    values: readonly (number | null)[],
    startMs: number,
    endMs: number,
): XYPoint[] | null {
    const avg = values.find((value): value is number => value !== null);
    if (avg === undefined) {
        return null;
    }

    const points: XYPoint[] = [];
    if (times.length === 0 || times[0] > startMs) {
        points.push({ x: startMs, y: avg });
    }
    for (const time of times) {
        if (time >= startMs && time <= endMs) {
            points.push({ x: time, y: avg });
        }
    }
    if (times.length === 0 || times[times.length - 1] < endMs) {
        points.push({ x: endMs, y: avg });
    }
    return points;
}

function buildDataset(
    item: LineChartSeries,
    times: readonly number[],
    startMs: number,
    endMs: number,
): ChartDataset<'line', XYPoint[]> | null {
    const data = item.isAverage
        ? buildAveragePoints(times, item.values, startMs, endMs)
        : times.map((time, index) => ({ x: time, y: item.values[index] ?? null }));
    if (data === null) {
        return null;
    }

    const color = readToken(item.colorToken);
    const hidePoints = item.isAverage || times.length > 24;

    return {
        label: item.label,
        data,
        borderColor: color,
        backgroundColor: color,
        borderWidth: 2,
        borderDash: item.dashed ? [5, 5] : [],
        pointRadius: hidePoints ? 0 : 3,
        pointHoverRadius: item.isAverage ? 0 : 5,
        cubicInterpolationMode: 'monotone',
        clip: 8,
        spanGaps: false,
    };
}

function buildOptions(
    startMs: number,
    endMs: number,
    ticks: readonly number[],
    formatValue: (value: number) => string,
    formatTick: (ms: number) => string,
    formatTooltipTitle: (ms: number) => string,
): ChartOptions<'line'> {
    const inkSoft = readToken('--ink-soft');
    const hairline = readToken('--hairline');

    return {
        animation: false,
        maintainAspectRatio: false,
        interaction: {
            // Not 'index': averages have extra end points, so equal indexes are different moments...
            mode: 'nearest',
            axis: 'x',
            intersect: false,
        },
        plugins: {
            tooltip: {
                callbacks: {
                    title(items) {
                        const x = items[0]?.parsed.x;
                        return typeof x === 'number' ? formatTooltipTitle(x) : '';
                    },
                    label(item) {
                        const y = item.parsed.y;
                        if (typeof y !== 'number') {
                            return '';
                        }
                        return ` ${formatValue(y)}  ${item.dataset.label ?? ''}`;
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
    times,
    series,
    startMs,
    endMs,
    ticks,
    formatValue,
    formatTick,
    formatTooltipTitle,
    ariaLabel,
}: LineChartProps) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) {
            return;
        }

        let chart: Chart<'line', XYPoint[]> | null = null;

        const draw = () => {
            chart?.destroy();
            const datasets = series
                .map((item) => buildDataset(item, times, startMs, endMs))
                .filter((dataset): dataset is ChartDataset<'line', XYPoint[]> => dataset !== null);

            chart = new Chart(canvas, {
                type: 'line',
                plugins: [crosshairPlugin],
                data: { datasets },
                options: buildOptions(startMs, endMs, ticks, formatValue, formatTick, formatTooltipTitle),
            });
        };

        draw();

        const media = window.matchMedia('(prefers-color-scheme: dark)');
        media.addEventListener('change', draw);

        return () => {
            media.removeEventListener('change', draw);
            chart?.destroy();
        };
    }, [times, series, startMs, endMs, ticks, formatValue, formatTick, formatTooltipTitle]);

    return (
        <div className="chart-plot">
            <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
        </div>
    );
}
