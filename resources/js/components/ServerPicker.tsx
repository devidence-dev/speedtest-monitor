import { MAX_VISIBLE_SERVERS, type ServerSlots, slotTone } from '../lib/servers';
import { Dot } from './ui/Dot';
import { ToggleChip } from './ui/ToggleChip';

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
                className="glass-control flex flex-wrap items-center gap-1 rounded-panel p-1"
            >
                <span className="hidden pr-1.5 pl-3 text-label font-semibold text-ink-soft sm:inline">Servers</span>
                {[...names].map(([id, name]) => {
                    const active = slotTone(slots, id) !== null;
                    return (
                        <ToggleChip
                            key={id}
                            color="var(--status-on)"
                            pressed={active}
                            disabled={!active && full}
                            onToggle={() => onToggle(id)}
                            icon={<Dot color="var(--status-on)" variant={active ? 'halo' : 'off'} />}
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
