import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ServerOption } from '../types/result.ts';
import {
    defaultSlots,
    loadVisibleServers,
    type ServerSlots,
    saveVisibleServers,
    selectedServerOptions,
    serverLabels,
    slotTone,
    toggleServer,
    VISIBLE_SERVERS_KEY,
} from './servers.ts';
import type { StorageLike } from './storage.ts';

function memoryStorage(initial: Record<string, string> = {}): StorageLike {
    const map = new Map<string, string>(Object.entries(initial));
    return {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value) => {
            map.set(key, value);
        },
    };
}

function throwingStorage(): StorageLike {
    return {
        getItem: () => {
            throw new Error('storage blocked');
        },
        setItem: () => {
            throw new Error('storage blocked');
        },
    };
}

function srv(id: number, name: string, location: string, tests: number): ServerOption {
    return { id, name, location, tests };
}

describe('defaultSlots', () => {
    it('handles 0, 1, 2, 3, and 5 servers', () => {
        assert.deepEqual(defaultSlots([]), [null, null, null]);

        assert.deepEqual(defaultSlots([srv(20, 'Alpha', 'Quito', 5)]), [20, null, null]);

        assert.deepEqual(defaultSlots([srv(30, 'Bravo', 'Quito', 5), srv(10, 'Alpha', 'Loja', 2)]), [10, 30, null]);

        assert.deepEqual(
            defaultSlots([
                srv(30, 'Charlie', 'Quito', 10),
                srv(10, 'Alpha', 'Loja', 20),
                srv(20, 'Bravo', 'Manta', 15),
            ]),
            [10, 20, 30],
        );

        assert.deepEqual(
            defaultSlots([
                srv(50, 'Echo', 'Quito', 5),
                srv(40, 'Delta', 'Loja', 40),
                srv(30, 'Charlie', 'Manta', 10),
                srv(20, 'Bravo', 'Cuenca', 30),
                srv(10, 'Alpha', 'Ambato', 50),
            ]),
            [10, 20, 40],
        );
    });

    it('keeps the same tones when servers swap places with similar counts', () => {
        const firstVisit = defaultSlots([
            srv(30, 'Charlie', 'Quito', 100),
            srv(10, 'Alpha', 'Loja', 101),
            srv(20, 'Bravo', 'Manta', 102),
        ]);
        const secondVisit = defaultSlots([
            srv(30, 'Charlie', 'Quito', 102),
            srv(10, 'Alpha', 'Loja', 101),
            srv(20, 'Bravo', 'Manta', 100),
        ]);
        assert.deepEqual(firstVisit, [10, 20, 30]);
        assert.deepEqual(secondVisit, [10, 20, 30]);
    });
});

describe('toggleServer and slotTone', () => {
    it('keeps other tones when turning a server off and fills the first empty slot when turning on', () => {
        const start: ServerSlots = [10, 20, 30];
        const afterOff = toggleServer(start, 20);
        assert.deepEqual(afterOff, [10, null, 30]);
        assert.equal(slotTone(afterOff, 10), 1);
        assert.equal(slotTone(afterOff, 20), null);
        assert.equal(slotTone(afterOff, 30), 3);

        const afterOn = toggleServer(afterOff, 40);
        assert.deepEqual(afterOn, [10, 40, 30]);
        assert.equal(slotTone(afterOn, 40), 2);
    });

    it('refuses a fourth server when all three slots are full', () => {
        const full: ServerSlots = [10, 20, 30];
        assert.deepEqual(toggleServer(full, 40), [10, 20, 30]);
    });
});

describe('visible servers storage', () => {
    const servers = [
        srv(10, 'Alpha', 'Quito', 30),
        srv(20, 'Bravo', 'Cuenca', 20),
        srv(30, 'Charlie', 'Loja', 10),
        srv(40, 'Delta', 'Manta', 5),
    ];

    it('round-trips valid slots', () => {
        const storage = memoryStorage();
        saveVisibleServers([30, null, 10], storage);
        assert.deepEqual(loadVisibleServers(servers, storage), [30, null, 10]);
    });

    it('falls back to defaults for missing, unavailable, or invalid content', () => {
        const fallback: ServerSlots = [10, 20, 30];
        assert.deepEqual(loadVisibleServers(servers, null), fallback);
        assert.deepEqual(loadVisibleServers(servers, memoryStorage()), fallback);
        assert.deepEqual(loadVisibleServers(servers, throwingStorage()), fallback);
        assert.deepEqual(loadVisibleServers(servers, memoryStorage({ [VISIBLE_SERVERS_KEY]: '{bad' })), fallback);
        assert.deepEqual(loadVisibleServers(servers, memoryStorage({ [VISIBLE_SERVERS_KEY]: '[10, 20]' })), fallback);
        assert.deepEqual(
            loadVisibleServers(servers, memoryStorage({ [VISIBLE_SERVERS_KEY]: '[10, 20, 30, 40]' })),
            fallback,
        );
        assert.deepEqual(
            loadVisibleServers(servers, memoryStorage({ [VISIBLE_SERVERS_KEY]: '[10, 10, null]' })),
            fallback,
        );
        assert.deepEqual(
            loadVisibleServers(servers, memoryStorage({ [VISIBLE_SERVERS_KEY]: '["10", 20, null]' })),
            fallback,
        );
    });

    it('ignores unknown server IDs and keeps known ones', () => {
        const storage = memoryStorage({ [VISIBLE_SERVERS_KEY]: '[999, 40, 20]' });
        assert.deepEqual(loadVisibleServers(servers, storage), [null, 40, 20]);
    });

    it('falls back to defaults when a non-empty choice only had unknown IDs', () => {
        const storage = memoryStorage({ [VISIBLE_SERVERS_KEY]: '[999, 888, null]' });
        assert.deepEqual(loadVisibleServers(servers, storage), [10, 20, 30]);
    });

    it('respects an explicitly empty choice', () => {
        const storage = memoryStorage({ [VISIBLE_SERVERS_KEY]: '[null, null, null]' });
        assert.deepEqual(loadVisibleServers(servers, storage), [null, null, null]);
    });

    it('swallows write errors when storage is unavailable', () => {
        assert.doesNotThrow(() => saveVisibleServers([10, null, null], throwingStorage()));
        assert.doesNotThrow(() => saveVisibleServers([10, null, null], null));
    });
});

describe('serverLabels', () => {
    it('uses name alone unless two offered servers share a name ignoring case', () => {
        const labels = serverLabels([
            srv(1, 'PUNTONET', 'Quito', 10),
            srv(2, 'Bravo', 'Cuenca', 5),
            srv(3, 'BRAVO', 'Loja', 3),
        ]);
        assert.equal(labels.get(1), 'Puntonet');
        assert.equal(labels.get(2), 'Bravo, Cuenca');
        assert.equal(labels.get(3), 'Bravo, Loja');
    });
});

describe('selectedServerOptions', () => {
    it('starts with Automatic and adds the ID when two entries look the same', () => {
        const options = selectedServerOptions([
            { id: 10, name: 'Alpha', location: 'Quito' },
            { id: 20, name: 'Beta', location: 'Cuenca' },
            { id: 30, name: 'Beta', location: 'Cuenca' },
            { id: 40, name: 'Gamma', location: '' },
        ]);
        assert.deepEqual(options, [
            { value: '', label: 'Automatic' },
            { value: '10', label: 'Alpha, Quito' },
            { value: '20', label: 'Beta, Cuenca (#20)' },
            { value: '30', label: 'Beta, Cuenca (#30)' },
            { value: '40', label: 'Gamma' },
        ]);
    });
});
