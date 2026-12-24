import { useMemo, useState } from 'react';
import { buildServerLines, type SeriesDefinition } from '../lib/dashboard';
import { loadVisibleSeries, saveVisibleSeries } from '../lib/series';
import type { ServerSlots } from '../lib/servers';
import type { ChartPoint } from '../types/result';
import { LineChart, type LineChartProps } from './LineChart';
import { SeriesLegend } from './SeriesLegend';
import { GlassPanel } from './ui/GlassPanel';

export interface SeriesPanelProps extends Omit<LineChartProps, 'lines' | 'ariaLabel'> {
    title: string;
    unit: string;
    revealKey: string;
    definitions: readonly SeriesDefinition[];
    storageKey: string;
    points: readonly ChartPoint[];
    slots: ServerSlots;
    names: ReadonlyMap<number, string>;
}

/** A chart with its title and the buttons that turn its series on and off. */
export function SeriesPanel({
    title,
    unit,
    revealKey,
    definitions,
    storageKey,
    points,
    slots,
    names,
    startMs,
    endMs,
    ...chart
}: Readonly<SeriesPanelProps>) {
    const [visibleKeys, setVisibleKeys] = useState(() =>
        loadVisibleSeries(
            storageKey,
            definitions.map((definition) => definition.key),
            definitions.filter((definition) => definition.defaultVisible).map((definition) => definition.key),
        ),
    );
    const lines = useMemo(
        () => buildServerLines({ definitions, visibleKeys, points, slots, names, startMs, endMs }),
        [definitions, visibleKeys, points, slots, names, startMs, endMs],
    );

    const toggle = (key: string) => {
        const next = visibleKeys.includes(key) ? visibleKeys.filter((item) => item !== key) : [...visibleKeys, key];
        saveVisibleSeries(storageKey, next);
        setVisibleKeys(next);
    };

    return (
        <GlassPanel className="p-4 md:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-heading font-bold tracking-tight">
                    {title} <span className="text-label font-normal text-ink-soft">{unit}</span>
                </h2>
                <SeriesLegend items={definitions} visible={visibleKeys} onToggle={toggle} />
            </div>
            <LineChart
                {...chart}
                unit={unit}
                revealKey={revealKey}
                lines={lines}
                startMs={startMs}
                endMs={endMs}
                ariaLabel={`${title} over the selected range`}
            />
        </GlassPanel>
    );
}
