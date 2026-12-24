import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    createDebouncer,
    DATE_FILTER_DEBOUNCE_MS,
    dateFilterQuery,
    MAX_DATE_FILTER_LENGTH,
    normalizeDateFilter,
} from './dateFilter.ts';

describe('dateFilter helpers', () => {
    it('uses a 300 ms debounce delay', () => {
        assert.equal(DATE_FILTER_DEBOUNCE_MS, 300);
    });

    it('trims and truncates input to 50 characters', () => {
        assert.equal(normalizeDateFilter('  23 dec 2026  '), '23 dec 2026');
        const long = `  ${'a'.repeat(80)}  `;
        assert.equal(normalizeDateFilter(long).length, MAX_DATE_FILTER_LENGTH);
    });

    it('builds query params without page so filtering resets to page 1 and removes empty date', () => {
        assert.deepEqual(dateFilterQuery(''), {});
        assert.deepEqual(dateFilterQuery('   '), {});
        assert.deepEqual(dateFilterQuery(' dec '), { date: 'dec' });
        assert.equal('page' in dateFilterQuery('dec'), false);
    });

    it('debounces calls and only fires the last value after the delay', async () => {
        const received: string[] = [];
        const debouncer = createDebouncer<string>((value) => received.push(value), 25);

        debouncer.schedule('d');
        debouncer.schedule('de');
        debouncer.schedule('dec');
        assert.deepEqual(received, []);

        await new Promise((resolve) => setTimeout(resolve, 60));
        assert.deepEqual(received, ['dec']);
    });

    it('cancels a pending call', async () => {
        const received: string[] = [];
        const debouncer = createDebouncer<string>((value) => received.push(value), 25);

        debouncer.schedule('dec');
        debouncer.cancel();

        await new Promise((resolve) => setTimeout(resolve, 60));
        assert.deepEqual(received, []);
    });
});
