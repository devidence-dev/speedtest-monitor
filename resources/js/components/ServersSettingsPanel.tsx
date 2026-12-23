import { Deferred, router } from '@inertiajs/react';
import { type ReactNode, type SubmitEvent, useState } from 'react';
import { formatTestCount } from '../lib/format';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { GlassPanel } from './ui/GlassPanel';
import { TextField } from './ui/TextField';

export interface SettingsServerRow {
    id: number;
    name: string;
    location: string;
    country: string;
    selected: boolean;
    tests: number;
}

export interface ListedServerRow {
    id: number;
    name: string;
    location: string;
    country: string;
    distance_km: number;
    selected: boolean;
}

export interface ListedServers {
    available: boolean;
    servers: ListedServerRow[];
}

export interface ServersSettingsPanelProps {
    servers: SettingsServerRow[];
    maxServers: number;
    search: string;
    listedServers?: ListedServers;
}

function serverText(server: { id: number; name: string; location: string }): string {
    const place = server.location ? `${server.name}, ${server.location}` : server.name;
    return `${place} (#${server.id})`;
}

interface ServerRowProps {
    name: string;
    detail: string;
    error: string | null;
    children: ReactNode;
}

function ServerRow({ name, detail, error, children }: Readonly<ServerRowProps>) {
    return (
        <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <div className="flex flex-1 flex-col gap-0.5">
                <span className="text-label font-semibold text-ink">{name}</span>
                <span className="text-caption text-ink-soft">{detail}</span>
                {error ? (
                    <span role="alert" className="text-caption font-medium text-danger">
                        {error}
                    </span>
                ) : null}
            </div>
            {children}
        </li>
    );
}

interface ListedServerListProps {
    listedServers: ListedServers | undefined;
    selectedIds: ReadonlySet<number>;
    atLimit: boolean;
    busyId: number | null;
    errorFor: (id: number) => string | null;
    onAdd: (id: number) => void;
}

function ListedServerList({
    listedServers,
    selectedIds,
    atLimit,
    busyId,
    errorFor,
    onAdd,
}: Readonly<ListedServerListProps>) {
    if (!listedServers?.available) {
        return <p className="text-label text-ink-soft">Ookla&rsquo;s server list is not available right now.</p>;
    }
    if (listedServers.servers.length === 0) {
        return <p className="text-label text-ink-soft">No matching servers found.</p>;
    }

    return (
        <ul className="flex flex-col divide-y divide-hairline">
            {listedServers.servers.map((server) => (
                <ServerRow
                    key={server.id}
                    name={server.name}
                    detail={`${[server.location, server.country].filter(Boolean).join(', ')} · #${server.id} · ${server.distance_km} km`}
                    error={errorFor(server.id)}
                >
                    {selectedIds.has(server.id) ? (
                        <Badge>Selected</Badge>
                    ) : (
                        <Button
                            aria-label={`Add ${serverText(server)}`}
                            disabled={atLimit || busyId !== null}
                            onClick={() => onAdd(server.id)}
                        >
                            {busyId === server.id ? 'Adding…' : 'Add'}
                        </Button>
                    )}
                </ServerRow>
            ))}
        </ul>
    );
}

export function ServersSettingsPanel({
    servers,
    maxServers,
    search,
    listedServers,
}: Readonly<ServersSettingsPanelProps>) {
    const [searchText, setSearchText] = useState(search);
    const [searching, setSearching] = useState(false);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [failure, setFailure] = useState<{ id: number; message: string } | null>(null);
    const [savedMessage, setSavedMessage] = useState<string | null>(null);

    const selected = servers.filter((server) => server.selected);
    // Saving reloads only the servers, so the list of Ookla stays and is not requested again.
    const selectedIds = new Set(selected.map((server) => server.id));
    const historyOnly = servers.filter((server) => !server.selected);
    const atLimit = selected.length >= maxServers;

    const errorFor = (id: number) => (failure?.id === id ? failure.message : null);

    const handleSearch = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const trimmed = searchText.trim();
        setSavedMessage(null);
        router.get('/settings', trimmed === '' ? {} : { search: trimmed }, {
            preserveState: true,
            preserveScroll: true,
            only: ['search', 'listedServers'],
            onStart: () => setSearching(true),
            onFinish: () => setSearching(false),
        });
    };

    const handleAdd = (serverId: number) => {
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
                onSuccess: () => setSavedMessage('Server added.'),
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
        <GlassPanel className="flex flex-col gap-5 p-4 md:p-5">
            <div className="flex flex-col gap-1">
                <h2 className="text-heading font-bold tracking-tight">Servers</h2>
                <p className="text-label text-ink-soft">
                    Choose up to {maxServers} servers for scheduled and manual tests.
                </p>
            </div>

            {savedMessage ? <output className="block text-label text-ink-soft">{savedMessage}</output> : null}

            <section aria-labelledby="selected-servers-heading" className="flex flex-col gap-2.5">
                <h3 id="selected-servers-heading" className="text-label font-semibold text-ink">
                    Selected ({selected.length} of {maxServers})
                </h3>
                {selected.length === 0 ? (
                    <p className="text-label text-ink-soft">
                        No server selected. Ookla chooses the server for each test.
                    </p>
                ) : (
                    <ul className="flex flex-col divide-y divide-hairline">
                        {selected.map((server) => (
                            <ServerRow
                                key={server.id}
                                name={server.name}
                                detail={[server.location, `#${server.id}`].filter(Boolean).join(' · ')}
                                error={errorFor(server.id)}
                            >
                                <Button
                                    aria-label={`Remove ${serverText(server)}`}
                                    disabled={busyId !== null}
                                    onClick={() => handleRemove(server.id)}
                                >
                                    {busyId === server.id ? 'Removing…' : 'Remove'}
                                </Button>
                            </ServerRow>
                        ))}
                    </ul>
                )}
                {atLimit ? (
                    <p className="text-label text-ink-soft">
                        The limit of {maxServers} selected servers has been reached. Remove one to add another.
                    </p>
                ) : null}
            </section>

            {historyOnly.length > 0 ? (
                <section aria-labelledby="history-servers-heading" className="flex flex-col gap-2.5">
                    <h3 id="history-servers-heading" className="text-label font-semibold text-ink">
                        From history
                    </h3>
                    <ul className="flex flex-col divide-y divide-hairline">
                        {historyOnly.map((server) => (
                            <ServerRow
                                key={server.id}
                                name={server.name}
                                detail={[server.location, `#${server.id}`, formatTestCount(server.tests)]
                                    .filter(Boolean)
                                    .join(' · ')}
                                error={errorFor(server.id)}
                            >
                                <Button
                                    aria-label={`Add ${serverText(server)}`}
                                    disabled={atLimit || busyId !== null}
                                    onClick={() => handleAdd(server.id)}
                                >
                                    {busyId === server.id ? 'Adding…' : 'Add'}
                                </Button>
                            </ServerRow>
                        ))}
                    </ul>
                </section>
            ) : null}

            <section aria-labelledby="search-servers-heading" className="flex flex-col gap-3">
                <h3 id="search-servers-heading" className="text-label font-semibold text-ink">
                    Search Ookla&rsquo;s list
                </h3>
                <form onSubmit={handleSearch} className="flex flex-wrap items-end gap-2">
                    <TextField
                        label="City or provider"
                        value={searchText}
                        maxLength={50}
                        placeholder="e.g. Quito"
                        wrapperClassName="grow basis-52"
                        onChange={(event) => setSearchText(event.target.value)}
                    />
                    <Button type="submit" disabled={searching} className="shrink-0">
                        {searching ? 'Searching…' : 'Search'}
                    </Button>
                </form>

                <Deferred
                    data="listedServers"
                    fallback={<p className="text-label text-ink-soft">Loading servers from Ookla…</p>}
                >
                    <ListedServerList
                        listedServers={listedServers}
                        selectedIds={selectedIds}
                        atLimit={atLimit}
                        busyId={busyId}
                        errorFor={errorFor}
                        onAdd={handleAdd}
                    />
                </Deferred>
            </section>
        </GlassPanel>
    );
}
