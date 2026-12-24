export type AppSection = 'dashboard' | 'history' | 'settings';

export function sectionFromPath(url: string): AppSection | null {
    const path = url.split(/[?#]/, 1)[0] || '/';
    if (path === '/') {
        return 'dashboard';
    }
    if (path === '/results') {
        return 'history';
    }
    if (path === '/settings') {
        return 'settings';
    }
    return null;
}
