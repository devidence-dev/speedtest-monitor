import type { SeriesColorToken } from '../lib/dashboard';
import { UNKNOWN } from '../lib/format';
import { GlassPanel } from './ui/GlassPanel';

export interface StatTileProps {
    label: string;
    value: string;
    unit: string;
    colorToken?: SeriesColorToken;
}

export function StatTile({ label, value, unit, colorToken }: Readonly<StatTileProps>) {
    return (
        <GlassPanel className="px-4 py-3.5 md:px-5 md:py-4">
            <dt className="flex items-center gap-2 text-label text-ink-soft">
                {colorToken ? (
                    <span
                        className="size-2.5 shrink-0 rounded-round"
                        style={{ backgroundColor: `var(${colorToken})` }}
                        aria-hidden="true"
                    />
                ) : null}
                {label}
            </dt>
            <dd className="text-figure font-bold leading-tight tracking-tight tabular-nums">
                {value}
                {value === UNKNOWN ? null : (
                    <small className="ml-1 text-body font-medium tracking-normal text-ink-soft">{unit}</small>
                )}
            </dd>
        </GlassPanel>
    );
}
