import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildTimeZoneOptions, CUSTOM_SCHEDULE, presetForExpression, SCHEDULE_PRESETS } from './schedule.ts';

describe('schedule presets', () => {
    it('defines the expected cron expressions in order', () => {
        assert.deepEqual(
            SCHEDULE_PRESETS.map((preset) => preset.value),
            ['', '*/30 * * * *', '0 * * * *', '0 */3 * * *', '0 */6 * * *', '0 0 * * *'],
        );
    });

    it('maps known expressions to their preset and unknown ones to custom', () => {
        assert.equal(presetForExpression(''), '');
        assert.equal(presetForExpression('*/30 * * * *'), '*/30 * * * *');
        assert.equal(presetForExpression('0 * * * *'), '0 * * * *');
        assert.equal(presetForExpression('0 */3 * * *'), '0 */3 * * *');
        assert.equal(presetForExpression('0 */6 * * *'), '0 */6 * * *');
        assert.equal(presetForExpression('0 0 * * *'), '0 0 * * *');
        assert.equal(presetForExpression(' 0 * * * * '), '0 * * * *');
        assert.equal(presetForExpression('15 2 * * 1'), CUSTOM_SCHEDULE);
        assert.equal(presetForExpression('*/5 * * * *'), CUSTOM_SCHEDULE);
    });
});

describe('buildTimeZoneOptions', () => {
    it('includes UTC and the saved zone even when missing from the browser list', () => {
        const options = buildTimeZoneOptions('Etc/Custom', ['Europe/Madrid', 'America/Guayaquil']);
        assert.deepEqual(
            options.map((option) => option.value),
            ['America/Guayaquil', 'Etc/Custom', 'Europe/Madrid', 'UTC'],
        );
    });

    it('deduplicates zones', () => {
        const options = buildTimeZoneOptions('UTC', ['UTC', 'America/New_York']);
        assert.deepEqual(
            options.map((option) => option.value),
            ['America/New_York', 'UTC'],
        );
    });
});
