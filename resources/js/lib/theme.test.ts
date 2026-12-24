import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { parseTheme, readStoredTheme, THEME_STORAGE_KEY, themeAttribute } from './theme.ts';

const APP_HTML_PATH = resolve(import.meta.dirname, '../../views/app.html');

describe('theme helpers', () => {
    it('uses speedtest.theme as the storage key', () => {
        assert.equal(THEME_STORAGE_KEY, 'speedtest.theme');
    });

    it('parses valid theme values and defaults invalid or missing values to auto', () => {
        assert.equal(parseTheme('auto'), 'auto');
        assert.equal(parseTheme('light'), 'light');
        assert.equal(parseTheme('dark'), 'dark');
        assert.equal(parseTheme(null), 'auto');
        assert.equal(parseTheme(undefined), 'auto');
        assert.equal(parseTheme(''), 'auto');
        assert.equal(parseTheme('sepia'), 'auto');
        assert.equal(parseTheme('LIGHT'), 'auto');
    });

    it('maps themes to the data-theme attribute value', () => {
        assert.equal(themeAttribute('auto'), null);
        assert.equal(themeAttribute('light'), 'light');
        assert.equal(themeAttribute('dark'), 'dark');
    });

    it('returns auto when storage throws', () => {
        const broken = {
            getItem() {
                throw new Error('blocked');
            },
        };
        assert.equal(readStoredTheme(broken), 'auto');
        assert.equal(readStoredTheme(null), 'auto');
        assert.equal(readStoredTheme(undefined), 'auto');
    });

    it('reads stored values from working storage', () => {
        const working = {
            getItem(key: string) {
                return key === THEME_STORAGE_KEY ? 'dark' : null;
            },
        };
        assert.equal(readStoredTheme(working), 'dark');
    });

    it('keeps the inline script in app.html aligned with lib/theme.ts', () => {
        const html = readFileSync(APP_HTML_PATH, 'utf8');
        const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
        assert.ok(scriptMatch, 'expected an inline <script> in resources/views/app.html');
        const script = scriptMatch[1];
        assert.ok(script.includes(THEME_STORAGE_KEY), 'inline script must use THEME_STORAGE_KEY');
        assert.ok(script.includes("'light'") || script.includes('"light"'), 'inline script must handle light');
        assert.ok(script.includes("'dark'") || script.includes('"dark"'), 'inline script must handle dark');
        assert.ok(script.includes('dataset.theme'), 'inline script must set data-theme');
        assert.ok(script.includes('try') && script.includes('catch'), 'inline script must guard blocked storage');
    });
});
