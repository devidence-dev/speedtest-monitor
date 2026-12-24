export interface SettingsServerRow {
    id: number;
    name: string;
    location: string;
    country: string;
    selected: boolean;
    tests: number;
}

export interface ListedServerRow {
    id: number;
    name: string;
    location: string;
    country: string;
    distance_km: number;
    selected: boolean;
}

export interface ListedServers {
    available: boolean;
    servers: ListedServerRow[];
}
