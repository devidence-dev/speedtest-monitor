import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    formatBytes,
    formatDate,
    formatDateTime,
    formatLatency,
    formatPercent,
    formatProviderName,
    formatRetentionConfirmation,
    formatSpeed,
    formatTestCount,
    formatTime,
} from './format.ts';

describe('formatSpeed', () => {
    it('converts bits per second to rounded Mbps with thousands separator', () => {
        assert.equal(formatSpeed(1_437_288_048), '1,437');
        assert.equal(formatSpeed(716_600_000), '717');
        assert.equal(formatSpeed(0), '0');
    });

    it('returns an em dash for null', () => {
        assert.equal(formatSpeed(null), '—');
    });
});

describe('formatLatency', () => {
    it('formats latency with one decimal place', () => {
        assert.equal(formatLatency(1.84), '1.8');
        assert.equal(formatLatency(12), '12.0');
        assert.equal(formatLatency(0), '0.0');
    });

    it('returns an em dash for null', () => {
        assert.equal(formatLatency(null), '—');
    });
});

describe('formatPercent', () => {
    it('formats percentage values', () => {
        assert.equal(formatPercent(0), '0');
        assert.equal(formatPercent(2.5), '2.5');
        assert.equal(formatPercent(100), '100');
    });

    it('returns an em dash for null', () => {
        assert.equal(formatPercent(null), '—');
    });
});

describe('date and time formatting', () => {
    it('formats in the configured time zone with a 24-hour clock', () => {
        const instant = '2026-01-15T17:00:00Z';
        assert.equal(formatDate(instant, 'America/Guayaquil'), '15 Jan');
        assert.equal(formatTime(instant, 'America/Guayaquil'), '12:00');
        assert.equal(formatDateTime(instant, 'America/Guayaquil'), '15 Jan, 12:00');
    });

    it('uses 00:00 rather than 24:00 at midnight', () => {
        assert.equal(formatTime('2026-01-15T00:00:00Z', 'UTC'), '00:00');
    });

    it('formats half-hour offset time zones accurately', () => {
        const instant = '2026-01-15T18:30:00Z';
        assert.equal(formatDate(instant, 'Asia/Kolkata'), '16 Jan');
        assert.equal(formatTime(instant, 'Asia/Kolkata'), '00:00');
        assert.equal(formatDateTime(instant, 'Asia/Kolkata'), '16 Jan, 00:00');
    });

    it('handles DST transitions in Europe/Madrid', () => {
        // Spring forward: 2026-03-29 01:00 UTC is 03:00 CEST.
        assert.equal(formatTime('2026-03-29T00:59:00Z', 'Europe/Madrid'), '01:59');
        assert.equal(formatTime('2026-03-29T01:00:00Z', 'Europe/Madrid'), '03:00');
        // Fall back: 2026-10-25 00:30 UTC is 02:30 CEST; 01:30 UTC is 02:30 CET.
        assert.equal(formatTime('2026-10-25T00:30:00Z', 'Europe/Madrid'), '02:30');
        assert.equal(formatTime('2026-10-25T01:30:00Z', 'Europe/Madrid'), '02:30');
        assert.equal(formatTime('2026-10-25T02:00:00Z', 'Europe/Madrid'), '03:00');
    });

    it('returns an em dash for null or invalid dates', () => {
        assert.equal(formatDate(null, 'UTC'), '—');
        assert.equal(formatTime(null, 'UTC'), '—');
        assert.equal(formatDateTime(null, 'UTC'), '—');
        assert.equal(formatDateTime('not-a-date', 'UTC'), '—');
    });
});

describe('formatBytes', () => {
    it('formats decimal byte units', () => {
        assert.equal(formatBytes(0), '0 B');
        assert.equal(formatBytes(999), '999 B');
        assert.equal(formatBytes(1_000), '1 KB');
        assert.equal(formatBytes(1_500_000), '1.5 MB');
        assert.equal(formatBytes(2_090_000_000), '2.1 GB');
        assert.equal(formatBytes(1_504_800_000_000), '1.5 TB');
    });
});

describe('formatRetentionConfirmation', () => {
    it('handles singular and plural forms', () => {
        assert.equal(formatRetentionConfirmation(1, 1), '1 result older than 1 day will be deleted for good.');
        assert.equal(formatRetentionConfirmation(1, 90), '1 result older than 90 days will be deleted for good.');
        assert.equal(formatRetentionConfirmation(312, 1), '312 results older than 1 day will be deleted for good.');
        assert.equal(formatRetentionConfirmation(312, 90), '312 results older than 90 days will be deleted for good.');
        assert.equal(
            formatRetentionConfirmation(1200, 30),
            '1,200 results older than 30 days will be deleted for good.',
        );
    });
});

describe('formatTestCount', () => {
    it('handles singular and plural test counts', () => {
        assert.equal(formatTestCount(0), '0 tests');
        assert.equal(formatTestCount(1), '1 test');
        assert.equal(formatTestCount(720), '720 tests');
        assert.equal(formatTestCount(1440), '1,440 tests');
    });
});

describe('formatProviderName', () => {
    it('calms words of four or more uppercase letters while preserving shorter words and mixed case', () => {
        assert.equal(formatProviderName('PUNTONET'), 'Puntonet');
        assert.equal(formatProviderName('CNT EP'), 'CNT EP');
        assert.equal(formatProviderName('iPlus'), 'iPlus');
        assert.equal(formatProviderName('ETAPA EP'), 'Etapa EP');
        assert.equal(formatProviderName('ÑANDÚ NET'), 'Ñandú NET');
        assert.equal(formatProviderName(''), '');
    });
});
