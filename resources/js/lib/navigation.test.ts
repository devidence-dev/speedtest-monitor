import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sectionFromPath } from './navigation.ts';

describe('sectionFromPath', () => {
    it('maps root to dashboard', () => {
        assert.equal(sectionFromPath('/'), 'dashboard');
        assert.equal(sectionFromPath('/?range=week'), 'dashboard');
    });

    it('maps /results and its queries to history', () => {
        assert.equal(sectionFromPath('/results'), 'history');
        assert.equal(sectionFromPath('/results?page=2'), 'history');
        assert.equal(sectionFromPath('/results?date=dec&page=2'), 'history');
        assert.equal(sectionFromPath('/results#top'), 'history');
    });

    it('maps /settings and its queries to settings', () => {
        assert.equal(sectionFromPath('/settings'), 'settings');
        assert.equal(sectionFromPath('/settings?search=Quito'), 'settings');
    });

    it('returns null for unknown paths', () => {
        assert.equal(sectionFromPath('/login'), null);
        assert.equal(sectionFromPath('/results-other'), null);
        assert.equal(sectionFromPath('/unknown'), null);
    });
});
