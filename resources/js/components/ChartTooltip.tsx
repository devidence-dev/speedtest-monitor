import { useLayoutEffect, useRef } from 'react';
import { placeTooltip, type TooltipContent } from '../lib/tooltip';
import { LineSample } from './SeriesLegend';

export interface ChartTooltipState {
    x: number;
    chartWidth: number;
    plotTop: number;
    plotBottom: number;
    timestampMs: number;
    content: TooltipContent;
}

export interface ChartTooltipProps {
    tooltip: ChartTooltipState | null;
    unit: string;
    formatNumber: (value: number) => string;
    formatTitle: (ms: number) => string;
}

export function ChartTooltip({ tooltip, unit, formatNumber, formatTitle }: Readonly<ChartTooltipProps>) {
    const boxRef = useRef<HTMLDivElement | null>(null);

    useLayoutEffect(() => {
        const el = boxRef.current;
        if (!el || !tooltip) {
            return;
        }
        const { left, beside } = placeTooltip(tooltip.x, el.offsetWidth, tooltip.chartWidth);
        el.style.left = `${left}px`;
        el.classList.toggle('chart-tooltip-top', !beside);
    }, [tooltip]);

    if (!tooltip) {
        return null;
    }

    const { groups } = tooltip.content;
    const singleGroup = groups.length === 1;
    const headerServer = singleGroup ? groups[0].serverName : undefined;

    return (
        <>
            <div
                aria-hidden="true"
                className="chart-crosshair"
                style={{
                    left: `${tooltip.x}px`,
                    top: `${tooltip.plotTop}px`,
                    height: `${Math.max(0, tooltip.plotBottom - tooltip.plotTop)}px`,
                }}
            />
            <div ref={boxRef} aria-hidden="true" className="glass-popover chart-tooltip">
                <div className="chart-tooltip-head">
                    <strong className="font-semibold tabular-nums text-ink">{formatTitle(tooltip.timestampMs)}</strong>
                    {headerServer ? <span className="text-caption text-ink-soft">{headerServer}</span> : null}
                </div>
                {groups.map((group) => (
                    <div key={group.serverId} className="chart-tooltip-group">
                        {!singleGroup && group.serverName ? (
                            <div className="chart-tooltip-group-name">{group.serverName}</div>
                        ) : null}
                        <div className="chart-tooltip-cols">
                            {group.columns.map((column) => (
                                <div key={column.key} className="chart-tooltip-col">
                                    <div className="flex items-center gap-1.5 text-caption text-ink-soft">
                                        <LineSample colorToken={column.colorToken} dashed={column.dashed} />
                                        <span>{column.label}</span>
                                    </div>
                                    <div className="chart-tooltip-value text-ink">
                                        {formatNumber(column.value)}{' '}
                                        <small className="text-caption font-medium tracking-normal text-ink-soft">
                                            {unit}
                                        </small>
                                    </div>
                                    {column.secondary ? (
                                        <div className="text-caption text-ink-soft tabular-nums">
                                            {column.secondary.label} {formatNumber(column.secondary.value)}
                                        </div>
                                    ) : null}
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}
