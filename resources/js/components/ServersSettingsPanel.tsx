import { router } from '@inertiajs/react';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { useMemo, useState } from 'react';
import { formatServer } from '../lib/dashboard';
import { formatProviderName } from '../lib/format';
import { MOTION_DURATIONS, MOTION_EASE, presenceMotion } from '../lib/motion';
import type { ListedServers, SettingsServerRow } from '../types/settings';
import { ServerCombobox } from './ServerCombobox';
import { SettingsSection } from './SettingsSection';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { FieldError } from './ui/FieldError';

export interface ServersSettingsPanelProps {
    servers: SettingsServerRow[];
    maxServers: number;
    search: string;
    listedServers?: ListedServers;
}

function serverText(server: { id: number; name: string; location: string }): string {
    return `${formatServer(server)} (#${server.id})`;
}

interface SelectedServerListProps {
    selected: readonly SettingsServerRow[];
    busyId: number | null;
    errorFor: (id: number) => string | null;
    onRemove: (id: number) => void;
    reduceMotion: boolean;
}

function SelectedServerList({ selected, busyId, errorFor, onRemove, reduceMotion }: Readonly<SelectedServerListProps>) {
    if (selected.length === 0) {
        return (
            <p className="mt-4 border-t border-hairline pt-4 text-label text-ink-soft">
                No server selected. Ookla chooses the server for each test.
            </p>
        );
    }

    return (
        <ul className="mt-4">
            <AnimatePresence initial={false}>
                {selected.map((server) => {
                    const error = errorFor(server.id);
                    return (
                        <m.li
                            key={server.id}
                            {...presenceMotion(reduceMotion, {
                                enter: { y: 6 },
                                leave: { y: -6 },
                                duration: MOTION_DURATIONS.chip,
                                ease: MOTION_EASE.enter,
                            })}
                            className="flex items-center justify-between gap-3 border-t border-hairline py-3"
                        >
                            <div className="flex flex-col">
                                <span className="text-label font-semibold text-ink">
                                    {formatProviderName(server.name)}
                                </span>
                                <span className="text-caption text-ink-soft">
                                    {[server.location, `#${server.id}`].filter(Boolean).join(' · ')}
                                </span>
                                {error ? <FieldError>{error}</FieldError> : null}
                            </div>
                            <Button
                                tone="danger-quiet"
                                aria-label={`Remove ${serverText(server)}`}
                                disabled={busyId !== null}
                                onClick={() => onRemove(server.id)}
                            >
                                {busyId === server.id ? 'Removing…' : 'Remove'}
                            </Button>
                        </m.li>
                    );
                })}
            </AnimatePresence>
        </ul>
    );
}

export function ServersSettingsPanel({
    servers,
    maxServers,
    search,
    listedServers,
}: Readonly<ServersSettingsPanelProps>) {
    const reduceMotion = useReducedMotion() ?? false;

    const [open, setOpen] = useState(false);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [failure, setFailure] = useState<{ id: number; message: string } | null>(null);
    const [savedMessage, setSavedMessage] = useState<string | null>(null);

    const selected = useMemo(() => servers.filter((server) => server.selected), [servers]);
    const selectedIds = useMemo(() => new Set(selected.map((server) => server.id)), [selected]);
    const atLimit = selected.length >= maxServers;

    const errorFor = (id: number) => (failure?.id === id ? failure.message : null);
    const fieldError = failure !== null && !selectedIds.has(failure.id) && !open ? failure.message : null;

    const handleAdd = (serverId: number) => {
        if (atLimit || busyId !== null) {
            return;
        }
        setFailure(null);
        setSavedMessage(null);
        router.post(
            '/settings/servers',
            { id: serverId, search },
            {
                only: ['servers'],
                preserveState: true,
                preserveScroll: true,
                onStart: () => setBusyId(serverId),
                onFinish: () => setBusyId(null),
                onSuccess: () => {
                    setSavedMessage('Server added.');
                    setOpen(false);
                },
                onError: (errors) =>
                    setFailure({ id: serverId, message: errors.id ?? errors.search ?? 'Could not add the server.' }),
            },
        );
    };

    const handleRemove = (serverId: number) => {
        setFailure(null);
        setSavedMessage(null);
        router.delete(`/settings/servers/${serverId}`, {
            only: ['servers'],
            preserveState: true,
            preserveScroll: true,
            onStart: () => setBusyId(serverId),
            onFinish: () => setBusyId(null),
            onSuccess: () => setSavedMessage('Server removed.'),
            onError: (errors) => setFailure({ id: serverId, message: errors.id ?? 'Could not remove the server.' }),
        });
    };

    return (
        <SettingsSection
            id="settings-servers-heading"
            title="Servers"
            description="Scheduled tests use one of these. With none selected, Ookla chooses."
            className="relative z-1"
        >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-label font-semibold text-ink">Add a server</h3>
                <Badge tone="well">
                    <span className="tabular-nums">
                        {selected.length} of {maxServers} selected
                    </span>
                </Badge>
            </div>

            <ServerCombobox
                servers={servers}
                listedServers={listedServers}
                search={search}
                selectedIds={selectedIds}
                atLimit={atLimit}
                maxServers={maxServers}
                busyId={busyId}
                errorFor={errorFor}
                open={open}
                onOpenChange={setOpen}
                onAdd={handleAdd}
            />

            {fieldError ? <FieldError className="mt-2">{fieldError}</FieldError> : null}
            {savedMessage ? <output className="mt-2 block text-label text-ink-soft">{savedMessage}</output> : null}

            <SelectedServerList
                selected={selected}
                busyId={busyId}
                errorFor={errorFor}
                onRemove={handleRemove}
                reduceMotion={reduceMotion}
            />
        </SettingsSection>
    );
}
