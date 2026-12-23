export interface StorageLike {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

export function browserStorage(): StorageLike | null {
    try {
        return typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage;
    } catch {
        return null;
    }
}

/** Returns undefined for a value that is missing, unreadable, or not JSON. */
export function readJSON(storage: StorageLike | null, key: string): unknown {
    try {
        const raw = storage?.getItem(key) ?? null;
        return raw === null ? undefined : JSON.parse(raw);
    } catch {
        return undefined;
    }
}

export function writeJSON(storage: StorageLike | null, key: string, value: unknown): void {
    try {
        storage?.setItem(key, JSON.stringify(value));
    } catch {
        // Storage may be unavailable or full.
    }
}
