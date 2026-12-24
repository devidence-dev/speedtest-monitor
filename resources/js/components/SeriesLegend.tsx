import type { SeriesColorToken } from '../lib/dashboard';
import { ToggleChip } from './ui/ToggleChip';

export interface SeriesLegendItem {
    key: string;
    label: string;
    colorToken: SeriesColorToken;
    dashed: boolean;
}

export interface SeriesLegendProps {
    items: readonly SeriesLegendItem[];
    visible: readonly string[];
    onToggle: (key: string) => void;
}

export interface LineSampleProps {
    colorToken: SeriesColorToken;
    dashed: boolean;
}

export function LineSample({ colorToken, dashed }: Readonly<LineSampleProps>) {
    return (
        <svg width="18" height="4" className="shrink-0" aria-hidden="true">
            <line
                x1="1"
                x2="17"
                y1="2"
                y2="2"
                stroke={`var(${colorToken})`}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={dashed ? '4 5' : undefined}
            />
        </svg>
    );
}

export function SeriesLegend({ items, visible, onToggle }: Readonly<SeriesLegendProps>) {
    return (
        <div className="flex flex-wrap gap-1.5">
            {items.map((item) => {
                const color = `var(${item.colorToken})`;
                return (
                    <ToggleChip
                        key={item.key}
                        color={color}
                        variant="legend"
                        pressed={visible.includes(item.key)}
                        onToggle={() => onToggle(item.key)}
                        icon={<LineSample colorToken={item.colorToken} dashed={item.dashed} />}
                    >
                        {item.label}
                    </ToggleChip>
                );
            })}
        </div>
    );
}
