export interface PickerHistoryServer {
    id: number;
    name: string;
    location: string;
    country: string;
    selected: boolean;
    tests: number;
}

export interface PickerListedServer {
    id: number;
    name: string;
    location: string;
    country: string;
    distance_km: number;
    selected: boolean;
}

export interface PickerOoklaList {
    available: boolean;
    servers: readonly PickerListedServer[];
}

export interface PickerOption {
    id: number;
    name: string;
    location: string;
    country: string;
    distanceKm?: number;
    tests?: number;
    selected: boolean;
    disabled: boolean;
}

export interface PickerGroup {
    id: 'history' | 'ookla';
    title: string;
    items: PickerOption[];
}

export interface BuildPickerGroupsInput {
    history: readonly PickerHistoryServer[];
    ookla: PickerOoklaList | undefined;
    query: string;
    selectedIds: ReadonlySet<number>;
    searching: boolean;
    atLimit: boolean;
}

function matchesQuery(
    server: { id: number; name: string; location: string; country: string },
    needle: string,
): boolean {
    if (needle === '') {
        return true;
    }
    const haystack = `${server.name} ${server.location} ${server.country} ${server.id}`.toLowerCase();
    return haystack.includes(needle);
}

export function buildPickerGroups({
    history,
    ookla,
    query,
    selectedIds,
    searching,
    atLimit,
}: Readonly<BuildPickerGroupsInput>): PickerGroup[] {
    const needle = query.trim().toLowerCase();
    const groups: PickerGroup[] = [];

    const historyItems: PickerOption[] = history
        .filter((server) => server.tests > 0 && matchesQuery(server, needle))
        .map((server) => {
            const isSelected = selectedIds.has(server.id);
            return {
                id: server.id,
                name: server.name,
                location: server.location,
                country: server.country,
                tests: server.tests,
                selected: isSelected,
                disabled: isSelected || atLimit,
            };
        });

    const historyIds = new Set(historyItems.map((item) => item.id));
    if (historyItems.length > 0) {
        groups.push({ id: 'history', title: 'Already in your history', items: historyItems });
    }

    if (!searching && ookla?.available) {
        const ooklaItems: PickerOption[] = ookla.servers
            .filter((server) => !historyIds.has(server.id))
            .map((server) => {
                const isSelected = selectedIds.has(server.id);
                return {
                    id: server.id,
                    name: server.name,
                    location: server.location,
                    country: server.country,
                    distanceKm: server.distance_km,
                    selected: isSelected,
                    disabled: isSelected || atLimit,
                };
            });

        if (ooklaItems.length > 0) {
            groups.push({
                id: 'ookla',
                title: needle === '' ? 'Near you' : 'From Ookla',
                items: ooklaItems,
            });
        }
    }

    return groups;
}

export function flattenSelectableIds(groups: readonly PickerGroup[]): number[] {
    const ids: number[] = [];
    for (const group of groups) {
        for (const item of group.items) {
            if (!item.disabled) {
                ids.push(item.id);
            }
        }
    }
    return ids;
}

export function moveActiveIndex(current: number, delta: 1 | -1, length: number): number {
    if (length <= 0) {
        return -1;
    }
    if (current < 0 || current >= length) {
        return delta === 1 ? 0 : length - 1;
    }
    return (current + delta + length) % length;
}

export interface PickerStatusNoteInput {
    atLimit: boolean;
    maxServers: number;
    searchFailed: boolean;
    searching: boolean;
    ookla: PickerOoklaList | undefined;
    totalItems: number;
}

export function pickerStatusNote({
    atLimit,
    maxServers,
    searchFailed,
    searching,
    ookla,
    totalItems,
}: Readonly<PickerStatusNoteInput>): string | null {
    if (atLimit) {
        return `The limit of ${maxServers} selected servers has been reached. Remove one to add another.`;
    }
    if (searchFailed) {
        return 'Could not search. Check the connection and type again.';
    }
    if (searching) {
        return 'Searching Ookla’s server list…';
    }
    if (ookla === undefined) {
        return 'Loading servers from Ookla…';
    }
    if (!ookla.available) {
        return 'Ookla’s server list is not available right now.';
    }
    if (totalItems === 0) {
        return 'No matching servers found.';
    }
    return null;
}
