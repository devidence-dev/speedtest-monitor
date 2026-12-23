import { Head, Link, usePoll } from '@inertiajs/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FailureNotice } from '../components/FailureNotice';
import { SeriesPanel } from '../components/SeriesPanel';
import { ServerPicker } from '../components/ServerPicker';
import { StatTile } from '../components/StatTile';
import { GlassPanel } from '../components/ui/GlassPanel';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { AppLayout } from '../layouts/AppLayout';
import {
    dashboardHref,
    describeStatus,
    formatServer,
    LATENCY_SERIES_DEFS,
    LATENCY_SERIES_KEY,
    rangeWindow,
    SPEED_SERIES_DEFS,
    SPEED_SERIES_KEY,
} from '../lib/dashboard';
import { formatDate, formatDateTime, formatLatency, formatPercent, formatSpeed, formatTime } from '../lib/format';
import { buildAxisTicks, type TimeRange } from '../lib/series';
import {
    loadVisibleServers,
    reconcileSlots,
    type ServerSlots,
    saveVisibleServers,
    serverLabels,
    toggleServer,
} from '../lib/servers';
import type { ChartPoint, Result, ServerOption } from '../types/result';

export interface DashboardProps {
    latest: Result | null;
    failure: Result | null;
    running: boolean;
    nextTestAt: string | null;
    timezone: string;
    range: TimeRange;
    servers: ServerOption[];
    points: ChartPoint[];
}

function StatusText({
    running,
    nextTestAt,
    timezone,
    nowMs,
}: Pick<DashboardProps, 'running' | 'nextTestAt' | 'timezone'> & { nowMs: number }) {
    const status = describeStatus(running, nextTestAt, timezone, nowMs);
    if (status.value === null) {
        return <>{status.label}</>;
    }
    return (
        <>
            {status.label} <b className="font-semibold text-ink">{status.value}</b>
        </>
    );
}

function formatMbpsValue(value: number): string {
    return `${formatSpeed(value * 1_000_000)} Mbps`;
}

function formatMsValue(value: number): string {
    return `${formatLatency(value)} ms`;
}

interface DashboardChartsProps {
    points: ChartPoint[];
    range: TimeRange;
    timezone: string;
    nowMs: number;
    slots: ServerSlots;
    names: ReadonlyMap<number, string>;
}

function DashboardCharts({ points, range, timezone, nowMs, slots, names }: DashboardChartsProps) {
    const { startMs, endMs } = useMemo(() => rangeWindow(range, nowMs), [range, nowMs]);
    const ticks = useMemo(() => buildAxisTicks(startMs, endMs, range, timezone), [startMs, endMs, range, timezone]);
    const formatTick = useCallback(
        (ms: number) => (range === '24h' ? formatTime(ms, timezone) : formatDate(ms, timezone)),
        [range, timezone],
    );
    const formatTooltipTitle = useCallback((ms: number) => formatDateTime(ms, timezone), [timezone]);
    const shared = { points, slots, names, startMs, endMs, ticks, formatTick, formatTooltipTitle };

    return (
        <>
            <SeriesPanel
                {...shared}
                title="Speed"
                unit="Mbps"
                definitions={SPEED_SERIES_DEFS}
                storageKey={SPEED_SERIES_KEY}
                formatValue={formatMbpsValue}
            />
            <SeriesPanel
                {...shared}
                title="Latency"
                unit="ms"
                definitions={LATENCY_SERIES_DEFS}
                storageKey={LATENCY_SERIES_KEY}
                formatValue={formatMsValue}
            />
        </>
    );
}

export default function Dashboard({
    latest,
    failure,
    running,
    nextTestAt,
    timezone,
    range,
    servers,
    points,
}: DashboardProps) {
    usePoll(60_000);

    const [nowMs, setNowMs] = useState(() => Date.now());
    const [slots, setSlots] = useState<ServerSlots>(() => loadVisibleServers(servers));

    useEffect(() => {
        setNowMs(Date.now());
    }, [points, nextTestAt, running, range, servers]);

    useEffect(() => {
        setSlots((current) => reconcileSlots(current, servers));
    }, [servers]);

    const labels = useMemo(() => serverLabels(servers), [servers]);
    // A single server needs no name.
    const names = useMemo(() => (labels.size > 1 ? labels : new Map<number, string>()), [labels]);

    const handleServerToggle = (serverId: number) => {
        const next = toggleServer(slots, serverId);
        saveVisibleServers(next);
        setSlots(next);
    };

    const hasAnyResult = latest !== null || failure !== null || points.length > 0;
    const status = <StatusText running={running} nextTestAt={nextTestAt} timezone={timezone} nowMs={nowMs} />;

    return (
        <AppLayout current="dashboard" status={status}>
            <Head title="Dashboard — Speedtest Monitor" />
            <h1 className="sr-only">Dashboard</h1>

            {failure ? (
                <FailureNotice date={formatDateTime(failure.started_at, timezone)} message={failure.error} />
            ) : null}

            {!hasAnyResult ? (
                <GlassPanel className="p-5">
                    <p className="text-ink-soft">No results yet.</p>
                </GlassPanel>
            ) : null}

            {latest ? (
                <>
                    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
                        <StatTile
                            label="Download"
                            value={formatSpeed(latest.download_bps)}
                            unit="Mbps"
                            colorToken="--series-download-1"
                        />
                        <StatTile
                            label="Upload"
                            value={formatSpeed(latest.upload_bps)}
                            unit="Mbps"
                            colorToken="--series-upload-1"
                        />
                        <StatTile
                            label="Ping"
                            value={formatLatency(latest.ping_ms)}
                            unit="ms"
                            colorToken="--series-ping-1"
                        />
                        <StatTile label="Packet loss" value={formatPercent(latest.packet_loss)} unit="%" />
                    </dl>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-label text-ink-soft">
                            Latest completed test: {formatDateTime(latest.started_at, timezone)},{' '}
                            {formatServer(latest.server)}
                        </p>
                        <div className="flex max-w-full flex-wrap items-center gap-3">
                            {names.size > 0 ? (
                                <ServerPicker names={names} slots={slots} onToggle={handleServerToggle} />
                            ) : null}
                            <SegmentedControl
                                label="Time range"
                                keepsPlace
                                items={[
                                    { href: dashboardHref('24h'), label: '24 hours', current: range === '24h' },
                                    { href: dashboardHref('week'), label: 'Week', current: range === 'week' },
                                    { href: dashboardHref('month'), label: 'Month', current: range === 'month' },
                                ]}
                            />
                        </div>
                    </div>

                    <DashboardCharts
                        points={points}
                        range={range}
                        timezone={timezone}
                        nowMs={nowMs}
                        slots={slots}
                        names={names}
                    />

                    <p className="text-label">
                        <Link href="/results" className="text-ink-soft underline underline-offset-4 hover:text-ink">
                            See every value in the history
                        </Link>
                    </p>
                </>
            ) : null}
        </AppLayout>
    );
}
