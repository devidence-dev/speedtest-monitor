import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildPickerGroups, flattenSelectableIds, moveActiveIndex, pickerStatusNote } from './serverPicker.ts';

const HISTORY = [
    { id: 1, name: 'Netlife', location: 'Guayaquil', country: 'Ecuador', selected: true, tests: 412 },
    { id: 2, name: 'PUNTONET', location: 'Quito', country: 'Ecuador', selected: false, tests: 388 },
];

const OOKLA = [
    { id: 2, name: 'PUNTONET', location: 'Quito', country: 'Ecuador', distance_km: 268, selected: false },
    { id: 3, name: 'Example Fiber', location: 'Quito', country: 'Ecuador', distance_km: 265, selected: false },
    { id: 4, name: 'Example Cable', location: 'Cuenca', country: 'Ecuador', distance_km: 127, selected: true },
];

describe('buildPickerGroups', () => {
    it('filters history by text and deduplicates Ookla servers already in history', () => {
        const groups = buildPickerGroups({
            history: HISTORY,
            ookla: { available: true, servers: OOKLA },
            query: 'quito',
            selectedIds: new Set([1, 4]),
            searching: false,
            atLimit: false,
        });

        assert.equal(groups.length, 2);
        assert.equal(groups[0].title, 'Already in your history');
        assert.deepEqual(
            groups[0].items.map((item) => item.id),
            [2],
        );
        assert.equal(groups[0].items[0].tests, 388);
        assert.equal(groups[0].items[0].selected, false);
        assert.equal(groups[0].items[0].disabled, false);

        assert.equal(groups[1].title, 'From Ookla');
        assert.deepEqual(
            groups[1].items.map((item) => item.id),
            [3, 4],
        );
        assert.equal(groups[1].items[0].selected, false);
        assert.equal(groups[1].items[0].disabled, false);
        assert.equal(groups[1].items[1].selected, true);
        assert.equal(groups[1].items[1].disabled, true);
    });

    it('keeps a selected server without tests out of the history group', () => {
        const groups = buildPickerGroups({
            history: [{ ...HISTORY[0], id: 4, tests: 0 }],
            ookla: { available: true, servers: OOKLA },
            query: '',
            selectedIds: new Set([4]),
            searching: false,
            atLimit: false,
        });
        assert.deepEqual(
            groups.map((group) => group.id),
            ['ookla'],
        );
        assert.equal(groups[0].items.find((item) => item.id === 4)?.selected, true);
    });

    it('uses Near you title when query is empty', () => {
        const groups = buildPickerGroups({
            history: HISTORY,
            ookla: { available: true, servers: OOKLA },
            query: '   ',
            selectedIds: new Set([1]),
            searching: false,
            atLimit: false,
        });
        assert.equal(groups[1].title, 'Near you');
    });

    it('hides stale Ookla results while searching while keeping history usable', () => {
        const groups = buildPickerGroups({
            history: HISTORY,
            ookla: { available: true, servers: OOKLA },
            query: 'net',
            selectedIds: new Set([1]),
            searching: true,
            atLimit: false,
        });
        assert.equal(groups.length, 1);
        assert.equal(groups[0].title, 'Already in your history');
        assert.equal(groups[0].items.length, 2);
    });

    it('marks selected and limit-blocked options as disabled', () => {
        const groups = buildPickerGroups({
            history: HISTORY,
            ookla: { available: true, servers: OOKLA },
            query: '',
            selectedIds: new Set([1]),
            searching: false,
            atLimit: true,
        });
        for (const group of groups) {
            for (const item of group.items) {
                assert.equal(item.disabled, true);
            }
        }
        assert.equal(groups[0].items[0].selected, true);
        assert.equal(groups[0].items[1].selected, false);
    });
});

describe('moveActiveIndex', () => {
    it('moves across selectable options only and wraps around', () => {
        const ids = [10, 20, 30];
        assert.equal(moveActiveIndex(-1, 1, ids.length), 0);
        assert.equal(moveActiveIndex(-1, -1, ids.length), 2);
        assert.equal(moveActiveIndex(0, 1, ids.length), 1);
        assert.equal(moveActiveIndex(2, 1, ids.length), 0);
        assert.equal(moveActiveIndex(0, -1, ids.length), 2);
        assert.equal(moveActiveIndex(0, 1, 0), -1);
    });
});

describe('flattenSelectableIds', () => {
    it('returns only non-disabled option ids in order', () => {
        const groups = buildPickerGroups({
            history: HISTORY,
            ookla: { available: true, servers: OOKLA },
            query: '',
            selectedIds: new Set([1, 4]),
            searching: false,
            atLimit: false,
        });
        assert.deepEqual(flattenSelectableIds(groups), [2, 3]);
    });
});

describe('pickerStatusNote', () => {
    it('describes limit, loading, unavailable, and empty states', () => {
        assert.match(
            pickerStatusNote({
                atLimit: true,
                maxServers: 10,
                searchFailed: false,
                searching: false,
                ookla: undefined,
                totalItems: 0,
            }) ?? '',
            /10/,
        );
        assert.match(
            pickerStatusNote({
                atLimit: false,
                maxServers: 10,
                searchFailed: false,
                searching: true,
                ookla: undefined,
                totalItems: 0,
            }) ?? '',
            /loading|searching/i,
        );
        assert.match(
            pickerStatusNote({
                atLimit: false,
                maxServers: 10,
                searchFailed: false,
                searching: false,
                ookla: { available: false, servers: [] },
                totalItems: 0,
            }) ?? '',
            /not available/i,
        );
        assert.match(
            pickerStatusNote({
                atLimit: false,
                maxServers: 10,
                searchFailed: false,
                searching: false,
                ookla: { available: true, servers: [] },
                totalItems: 0,
            }) ?? '',
            /no matching/i,
        );
        assert.equal(
            pickerStatusNote({
                atLimit: false,
                maxServers: 10,
                searchFailed: false,
                searching: false,
                ookla: { available: true, servers: OOKLA },
                totalItems: 2,
            }),
            null,
        );
    });

    it('reports a failed search before the searching state, and the limit before both', () => {
        const failed = {
            atLimit: false,
            maxServers: 10,
            searchFailed: true,
            searching: true,
            ookla: undefined,
            totalItems: 2,
        };
        assert.equal(pickerStatusNote(failed), 'Could not search. Check the connection and type again.');
        assert.equal(
            pickerStatusNote({ ...failed, searching: false }),
            'Could not search. Check the connection and type again.',
        );
        assert.match(pickerStatusNote({ ...failed, atLimit: true }) ?? '', /limit of 10/);
    });
});
