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

export function SeriesLegend({ items, visible, onToggle }: Readonly<SeriesLegendProps>) {
    return (
        <div className="flex flex-wrap gap-1.5">
            {items.map((item) => {
                const color = `var(${item.colorToken})`;
                const icon = (
                    <svg width="18" height="4" className="shrink-0" aria-hidden="true">
                        <line
                            x1="1"
                            x2="17"
                            y1="2"
                            y2="2"
                            stroke={color}
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeDasharray={item.dashed ? '4 5' : undefined}
                        />
                    </svg>
                );
                return (
                    <ToggleChip
                        key={item.key}
                        color={color}
                        variant="legend"
                        pressed={visible.includes(item.key)}
                        onToggle={() => onToggle(item.key)}
                        icon={icon}
                    >
                        {item.label}
                    </ToggleChip>
                );
            })}
        </div>
    );
}
