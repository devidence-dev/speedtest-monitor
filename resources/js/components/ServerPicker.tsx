import { seriesColorToken } from '../lib/dashboard';
import { MAX_VISIBLE_SERVERS, type ServerSlots, slotTone, type Tone } from '../lib/servers';
import { ToggleChip } from './ui/ToggleChip';

const HUES = ['download', 'upload', 'ping'] as const;

function ToneSample({ tone }: Readonly<{ tone: Tone | null }>) {
    return (
        <svg width="16" height="12" viewBox="0 0 16 12" className="shrink-0" aria-hidden="true">
            {HUES.map((hue, index) => (
                <rect
                    key={hue}
                    y={1 + index * 4}
                    width="16"
                    height="2"
                    rx="1"
                    fill={tone === null ? 'var(--ink-soft)' : `var(${seriesColorToken(hue, tone)})`}
                />
            ))}
        </svg>
    );
}

export interface ServerPickerProps {
    names: ReadonlyMap<number, string>;
    slots: ServerSlots;
    onToggle: (serverId: number) => void;
}

export function ServerPicker({ names, slots, onToggle }: Readonly<ServerPickerProps>) {
    const full = !slots.includes(null);

    return (
        <div className="flex flex-col items-start gap-1.5">
            <fieldset
                aria-label="Servers"
                className="flex flex-wrap items-center gap-1 rounded-panel border border-rim bg-glass-well p-1"
            >
                <span className="hidden px-2.5 text-label font-semibold text-ink-soft sm:inline">Servers</span>
                {[...names].map(([id, name]) => {
                    const tone = slotTone(slots, id);
                    return (
                        <ToggleChip
                            key={id}
                            pressed={tone !== null}
                            disabled={tone === null && full}
                            onToggle={() => onToggle(id)}
                            icon={<ToneSample tone={tone} />}
                        >
                            {name}
                        </ToggleChip>
                    );
                })}
            </fieldset>
            {full && names.size > MAX_VISIBLE_SERVERS ? (
                <p className="text-caption text-ink-soft">
                    Up to {MAX_VISIBLE_SERVERS} servers at once. Turn one off to show another.
                </p>
            ) : null}
        </div>
    );
}
