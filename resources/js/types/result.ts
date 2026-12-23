export type ResultStatus = 'running' | 'completed' | 'failed';

export type ResultTrigger = 'scheduled' | 'manual';

export interface Server {
    id: number;
    name: string;
    location: string;
    country: string;
    host: string;
    selected: boolean;
}

export interface ServerOption {
    id: number;
    name: string;
    location: string;
    tests: number;
}

export interface SelectedServer {
    id: number;
    name: string;
    location: string;
}

export interface Result {
    id: number;
    started_at: string;
    status: ResultStatus;
    trigger: ResultTrigger;
    server_id: number | null;
    error: string | null;
    download_bps: number | null;
    upload_bps: number | null;
    download_bytes: number | null;
    upload_bytes: number | null;
    ping_ms: number | null;
    ping_jitter_ms: number | null;
    download_latency_ms: number | null;
    download_jitter_ms: number | null;
    upload_latency_ms: number | null;
    upload_jitter_ms: number | null;
    packet_loss: number | null;
    server: Server | null;
}

export interface ChartPoint {
    started_at: string;
    server_id: number | null;
    download_bps: number | null;
    upload_bps: number | null;
    ping_ms: number | null;
    ping_jitter_ms: number | null;
    download_latency_ms: number | null;
    download_jitter_ms: number | null;
    upload_latency_ms: number | null;
    upload_jitter_ms: number | null;
}

export interface Paginator<T> {
    current_page: number;
    data: T[];
    first_page_url: string;
    last_page: number;
    last_page_url: string;
    next_page_url: string | null;
    per_page: number;
    prev_page_url: string | null;
    total: number;
}
