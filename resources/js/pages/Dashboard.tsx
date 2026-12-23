import { Head, Link, router, usePoll } from '@inertiajs/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FailureNotice } from '../components/FailureNotice';
import { LineChart } from '../components/LineChart';
import { SeriesLegend } from '../components/SeriesLegend';
import { StatTile } from '../components/StatTile';
import { GlassPanel } from '../components/ui/GlassPanel';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Select } from '../components/ui/Select';
import { AppLayout } from '../layouts/AppLayout';
import {
    buildSeries,
    dashboardHref,
    describeStatus,
    extractTimes,
    formatServer,
    LATENCY_SERIES_DEFS,
    LATENCY_SERIES_KEY,
    rangeWindow,
    type SeriesDefinition,
    SPEED_SERIES_DEFS,
    SPEED_SERIES_KEY,
} from '../lib/dashboard';
import { formatDate, formatDateTime, formatLatency, formatPercent, formatSpeed, formatTime } from '../lib/format';
import { buildAxisTicks, loadVisibleSeries, saveVisibleSeries, type TimeRange } from '../lib/series';
import type { ChartPoint, Result, ServerOption } from '../types/result';

export interface DashboardProps {
    latest: Result | null;
    failure: Result | null;
    running: boolean;
    nextTestAt: string | null;
    timezone: string;
    range: TimeRange;
    servers: ServerOption[];
    server: number | null;
    points: ChartPoint[];
}

function initialVisible(storageKey: string, defs: readonly SeriesDefinition[]): string[] {
    return loadVisibleSeries(
        storageKey,
        defs.map((def) => def.key),
        defs.filter((def) => def.defaultVisible).map((def) => def.key),
    );
}

function useVisibleSeries(storageKey: string, defs: readonly SeriesDefinition[]) {
    const [visible, setVisible] = useState<string[]>(() => initialVisible(storageKey, defs));

    const toggle = useCallback(
        (key: string) => {
            setVisible((current) => {
                const next = current.includes(key) ? current.filter((item) => item !== key) : [...current, key];
                saveVisibleSeries(storageKey, next);
                return next;
            });
        },
        [storageKey],
    );

    return [visible, toggle] as const;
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

function DashboardCharts({
    points,
    range,
    timezone,
    nowMs,
}: {
    points: ChartPoint[];
    range: TimeRange;
    timezone: string;
    nowMs: number;
}) {
    const [visibleSpeedKeys, toggleSpeed] = useVisibleSeries(SPEED_SERIES_KEY, SPEED_SERIES_DEFS);
    const [visibleLatencyKeys, toggleLatency] = useVisibleSeries(LATENCY_SERIES_KEY, LATENCY_SERIES_DEFS);

    const { startMs, endMs } = useMemo(() => rangeWindow(range, nowMs), [range, nowMs]);
    const times = useMemo(() => extractTimes(points), [points]);
    const ticks = useMemo(() => buildAxisTicks(startMs, endMs, range, timezone), [startMs, endMs, range, timezone]);

    const speedSeries = useMemo(
        () => buildSeries(SPEED_SERIES_DEFS, points).filter((item) => visibleSpeedKeys.includes(item.key)),
        [points, visibleSpeedKeys],
    );
    const latencySeries = useMemo(
        () => buildSeries(LATENCY_SERIES_DEFS, points).filter((item) => visibleLatencyKeys.includes(item.key)),
        [points, visibleLatencyKeys],
    );

    const formatTick = useCallback(
        (ms: number) => (range === '24h' ? formatTime(ms, timezone) : formatDate(ms, timezone)),
        [range, timezone],
    );
    const formatTooltipTitle = useCallback((ms: number) => formatDateTime(ms, timezone), [timezone]);

    return (
        <>
            <GlassPanel className="p-4 md:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-heading font-bold tracking-tight">
                        Speed <span className="text-label font-normal text-ink-soft">Mbps</span>
                    </h2>
                    <SeriesLegend items={SPEED_SERIES_DEFS} visible={visibleSpeedKeys} onToggle={toggleSpeed} />
                </div>
                <LineChart
                    times={times}
                    series={speedSeries}
                    startMs={startMs}
                    endMs={endMs}
                    ticks={ticks}
                    formatValue={formatMbpsValue}
                    formatTick={formatTick}
                    formatTooltipTitle={formatTooltipTitle}
                    ariaLabel="Speed over the selected range"
                />
            </GlassPanel>
            <GlassPanel className="p-4 md:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-heading font-bold tracking-tight">
                        Latency <span className="text-label font-normal text-ink-soft">ms</span>
                    </h2>
                    <SeriesLegend items={LATENCY_SERIES_DEFS} visible={visibleLatencyKeys} onToggle={toggleLatency} />
                </div>
                <LineChart
                    times={times}
                    series={latencySeries}
                    startMs={startMs}
                    endMs={endMs}
                    ticks={ticks}
                    formatValue={formatMsValue}
                    formatTick={formatTick}
                    formatTooltipTitle={formatTooltipTitle}
                    ariaLabel="Latency over the selected range"
                />
            </GlassPanel>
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
    server,
    points,
}: DashboardProps) {
    usePoll(60_000);

    const [nowMs, setNowMs] = useState(() => Date.now());
    useEffect(() => {
        setNowMs(Date.now());
    }, [points, nextTestAt, running, range, server]);

    const serverOptions = useMemo(
        () => [
            { value: '', label: 'All servers' },
            ...servers.map((item) => ({ value: String(item.id), label: formatServer(item) })),
        ],
        [servers],
    );

    const handleServerChange = useCallback(
        (value: string) => {
            const nextServer = value === '' ? null : Number(value);
            router.get(dashboardHref(range, nextServer), {}, { preserveScroll: true, preserveState: true });
        },
        [range],
    );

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
                            colorToken="--series-download"
                        />
                        <StatTile
                            label="Upload"
                            value={formatSpeed(latest.upload_bps)}
                            unit="Mbps"
                            colorToken="--series-upload"
                        />
                        <StatTile
                            label="Ping"
                            value={formatLatency(latest.ping_ms)}
                            unit="ms"
                            colorToken="--series-ping"
                        />
                        <StatTile label="Packet loss" value={formatPercent(latest.packet_loss)} unit="%" />
                    </dl>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-label text-ink-soft">
                            Latest completed test: {formatDateTime(latest.started_at, timezone)},{' '}
                            {formatServer(latest.server)}
                        </p>
                        <div className="flex max-w-full flex-wrap items-center gap-3">
                            {servers.length >= 2 ? (
                                <Select
                                    label="Server"
                                    value={server === null ? '' : String(server)}
                                    options={serverOptions}
                                    onChange={handleServerChange}
                                />
                            ) : null}
                            <SegmentedControl
                                label="Time range"
                                keepsPlace
                                items={[
                                    { href: dashboardHref('24h', server), label: '24 hours', current: range === '24h' },
                                    { href: dashboardHref('week', server), label: 'Week', current: range === 'week' },
                                    {
                                        href: dashboardHref('month', server),
                                        label: 'Month',
                                        current: range === 'month',
                                    },
                                ]}
                            />
                        </div>
                    </div>

                    <DashboardCharts points={points} range={range} timezone={timezone} nowMs={nowMs} />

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
