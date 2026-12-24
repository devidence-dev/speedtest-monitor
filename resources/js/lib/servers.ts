import type { SelectedServer, ServerOption } from '../types/result.ts';
import { formatServer } from './dashboard.ts';
import { formatProviderName } from './format.ts';
import { browserStorage, readJSON, type StorageLike, writeJSON } from './storage.ts';

export type Tone = 1 | 2 | 3;

export type ServerSlots = [number | null, number | null, number | null];

export const MAX_VISIBLE_SERVERS = 3;
export const VISIBLE_SERVERS_KEY = 'speedtest.visibleServers';

export function defaultSlots(servers: readonly ServerOption[]): ServerSlots {
    const top = [...servers]
        .sort((a, b) => b.tests - a.tests || a.id - b.id)
        .slice(0, MAX_VISIBLE_SERVERS)
        .sort((a, b) => a.id - b.id);

    return [top[0]?.id ?? null, top[1]?.id ?? null, top[2]?.id ?? null];
}

export function toggleServer(slots: ServerSlots, serverId: number): ServerSlots {
    const existing = slots.indexOf(serverId);
    if (existing !== -1) {
        const next: ServerSlots = [...slots];
        next[existing] = null;
        return next;
    }

    const empty = slots.indexOf(null);
    if (empty === -1) {
        return slots;
    }

    const next: ServerSlots = [...slots];
    next[empty] = serverId;
    return next;
}

export function slotTone(slots: ServerSlots, serverId: number): Tone | null {
    const index = slots.indexOf(serverId);
    if (index === -1) {
        return null;
    }
    return (index + 1) as Tone;
}

/** Empties the slots of servers that are gone. A choice that loses every server becomes the default. */
export function reconcileSlots(current: ServerSlots, servers: readonly ServerOption[]): ServerSlots {
    const offered = new Set(servers.map((server) => server.id));
    if (current.every((id) => id === null || offered.has(id))) {
        return current;
    }
    const kept = current.map((id) => (id !== null && offered.has(id) ? id : null)) as ServerSlots;
    return kept.every((id) => id === null) ? defaultSlots(servers) : kept;
}

function isValidSlotArray(value: unknown): value is ServerSlots {
    if (!Array.isArray(value) || value.length !== MAX_VISIBLE_SERVERS) {
        return false;
    }
    const seen = new Set<number>();
    for (const entry of value) {
        if (entry === null) {
            continue;
        }
        if (typeof entry !== 'number' || !Number.isInteger(entry) || entry <= 0 || seen.has(entry)) {
            return false;
        }
        seen.add(entry);
    }
    return true;
}

export function loadVisibleServers(
    servers: readonly ServerOption[],
    storage: StorageLike | null = browserStorage(),
): ServerSlots {
    const stored = readJSON(storage, VISIBLE_SERVERS_KEY);
    return isValidSlotArray(stored) ? reconcileSlots(stored, servers) : defaultSlots(servers);
}

export function saveVisibleServers(slots: ServerSlots, storage: StorageLike | null = browserStorage()): void {
    writeJSON(storage, VISIBLE_SERVERS_KEY, slots);
}

export function serverLabels(servers: readonly ServerOption[]): Map<number, string> {
    const counts = new Map<string, number>();
    for (const server of servers) {
        const key = server.name.toLowerCase();
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    const labels = new Map<number, string>();
    for (const server of servers) {
        const duplicate = (counts.get(server.name.toLowerCase()) ?? 0) > 1;
        const label = duplicate ? formatServer(server) : formatProviderName(server.name);
        labels.set(server.id, label);
    }
    return labels;
}

export function selectedServerOptions(servers: readonly SelectedServer[]): { value: string; label: string }[] {
    const counts = new Map<string, number>();
    for (const server of servers) {
        const key = formatServer(server);
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    return [
        { value: '', label: 'Automatic' },
        ...servers.map((server) => {
            const base = formatServer(server);
            const duplicate = (counts.get(base) ?? 0) > 1;
            return {
                value: String(server.id),
                label: duplicate ? `${base} (#${server.id})` : base,
            };
        }),
    ];
}
