import { Head, Link, router, usePage } from '@inertiajs/react';
import { useReducedMotion } from 'motion/react';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { FailureNotice } from '../components/FailureNotice';
import { SeriesPanel } from '../components/SeriesPanel';
import { ServerPicker } from '../components/ServerPicker';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EnterSection } from '../components/ui/EnterSection';
import { GlassPanel } from '../components/ui/GlassPanel';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Select } from '../components/ui/Select';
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
    selectedServerOptions,
    serverLabels,
    toggleServer,
} from '../lib/servers';
import type { SharedAuthProps } from '../types/auth';
import type { ChartPoint, Result, SelectedServer, ServerOption } from '../types/result';

export interface DashboardProps {
    latest: Result | null;
    failure: Result | null;
    running: boolean;
    nextTestAt: string | null;
    timezone: string;
    range: TimeRange;
    servers: ServerOption[];
    selectedServers: SelectedServer[] | null;
    points: ChartPoint[];
}

function StatusChip({
    running,
    nextTestAt,
    timezone,
    nowMs,
    reduceMotion,
}: Readonly<Pick<DashboardProps, 'running' | 'nextTestAt' | 'timezone'> & { nowMs: number; reduceMotion: boolean }>) {
    const status = describeStatus(running, nextTestAt, timezone, nowMs);
    const dotClass = running && !reduceMotion ? 'status-dot status-dot-live' : 'status-dot';
    return (
        <Badge tone="well">
            <span className={dotClass} aria-hidden="true" />
            {status.label}
            {status.value ? <strong className="font-semibold tabular-nums text-ink">{status.value}</strong> : null}
        </Badge>
    );
}

function formatMbpsValue(value: number): string {
    return `${formatSpeed(value * 1_000_000)} Mbps`;
}

function formatMsValue(value: number): string {
    return `${formatLatency(value)} ms`;
}

interface MetricItemProps {
    label: string;
    value: number | null;
    format: (value: number) => string;
    unit: string;
    colorToken?: string;
    className?: string;
}

function MetricItem({ label, value, format, unit, colorToken, className }: Readonly<MetricItemProps>) {
    return (
        <div className={['flex flex-col gap-1', className ?? ''].filter(Boolean).join(' ')}>
            <dt className="flex items-center gap-2 text-label font-medium text-ink-soft">
                {colorToken ? (
                    <span
                        className="h-2 w-2 shrink-0 rounded-round"
                        style={{ backgroundColor: `var(${colorToken})` }}
                        aria-hidden="true"
                    />
                ) : null}
                {label}
            </dt>
            <dd className="text-figure font-bold leading-tight tracking-tight tabular-nums text-ink">
                <AnimatedNumber value={value} format={format} />
                {value === null ? null : (
                    <small className="ml-1 text-body font-medium tracking-normal text-ink-soft">{unit}</small>
                )}
            </dd>
        </div>
    );
}

interface ManualTestControlsProps {
    running: boolean;
    starting: boolean;
    serverId: string;
    options: readonly { value: string; label: string }[];
    error: string | null;
    onServerChange: (value: string) => void;
    onStart: () => void;
}

function ManualTestControls({
    running,
    starting,
    serverId,
    options,
    error,
    onServerChange,
    onStart,
}: Readonly<ManualTestControlsProps>) {
    const busy = running || starting;
    return (
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
            <div className="flex w-full items-center gap-2 sm:w-auto">
                {options.length > 0 ? (
                    <Select
                        label="Server for manual test"
                        value={serverId}
                        options={options}
                        disabled={busy}
                        onChange={onServerChange}
                        className="grow sm:grow-0"
                    />
                ) : null}
                <Button tone="primary" disabled={busy} onClick={onStart} className="shrink-0 whitespace-nowrap">
                    {busy ? 'Testing…' : 'Test now'}
                </Button>
            </div>
            {error ? (
                <p role="alert" className="text-caption font-medium text-danger">
                    {error}
                </p>
            ) : null}
        </div>
    );
}

interface LatestTestPanelProps {
    latest: Result | null;
    running: boolean;
    nextTestAt: string | null;
    timezone: string;
    nowMs: number;
    reduceMotion: boolean;
    testControls: ReactNode;
}

function LatestTestPanel({
    latest,
    running,
    nextTestAt,
    timezone,
    nowMs,
    reduceMotion,
    testControls,
}: Readonly<LatestTestPanelProps>) {
    return (
        <GlassPanel className="relative overflow-hidden p-4 md:p-5">
            {running && !reduceMotion ? (
                <div className="panel-sweep" aria-hidden="true">
                    <span />
                </div>
            ) : null}

            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-2">
                    <h1 className="text-heading font-bold tracking-tight text-ink">Latest test</h1>
                    <div className="flex flex-wrap items-center gap-1.5">
                        {latest ? (
                            <>
                                <Badge tone="well">
                                    <strong className="font-semibold tabular-nums text-ink">
                                        {formatDateTime(latest.started_at, timezone)}
                                    </strong>
                                </Badge>
                                <Badge tone="well" className="max-w-full min-w-0" title={formatServer(latest.server)}>
                                    <span className="truncate">{formatServer(latest.server)}</span>
                                </Badge>
                            </>
                        ) : null}
                        <StatusChip
                            running={running}
                            nextTestAt={nextTestAt}
                            timezone={timezone}
                            nowMs={nowMs}
                            reduceMotion={reduceMotion}
                        />
                    </div>
                </div>
                {testControls}
            </div>

            {latest ? (
                <dl className="mt-5 grid grid-cols-2 gap-y-4 border-t border-hairline pt-4 md:grid-cols-4 md:gap-y-0">
                    <MetricItem
                        label="Download"
                        value={latest.download_bps}
                        format={formatSpeed}
                        unit="Mbps"
                        colorToken="--series-download-1"
                        className="pr-4 md:pr-6"
                    />
                    <MetricItem
                        label="Upload"
                        value={latest.upload_bps}
                        format={formatSpeed}
                        unit="Mbps"
                        colorToken="--series-upload-1"
                        className="border-l border-hairline pl-4 md:px-6"
                    />
                    <MetricItem
                        label="Ping"
                        value={latest.ping_ms}
                        format={formatLatency}
                        unit="ms"
                        colorToken="--series-ping-1"
                        className="pr-4 md:border-l md:border-hairline md:px-6"
                    />
                    <MetricItem
                        label="Packet loss"
                        value={latest.packet_loss}
                        format={formatPercent}
                        unit="%"
                        className="border-l border-hairline pl-4 md:pl-6"
                    />
                </dl>
            ) : (
                <p className="mt-4 border-t border-hairline pt-4 text-label text-ink-soft">No results yet.</p>
            )}
        </GlassPanel>
    );
}

interface DashboardChartsProps {
    points: ChartPoint[];
    range: TimeRange;
    timezone: string;
    nowMs: number;
    slots: ServerSlots;
    names: ReadonlyMap<number, string>;
}

function DashboardCharts({ points, range, timezone, nowMs, slots, names }: Readonly<DashboardChartsProps>) {
    const { startMs, endMs } = useMemo(() => rangeWindow(range, nowMs), [range, nowMs]);
    const ticks = useMemo(() => buildAxisTicks(startMs, endMs, range, timezone), [startMs, endMs, range, timezone]);
    const formatTick = useCallback(
        (ms: number) => (range === '24h' ? formatTime(ms, timezone) : formatDate(ms, timezone)),
        [range, timezone],
    );
    const formatTooltipTitle = useCallback((ms: number) => formatDateTime(ms, timezone), [timezone]);
    const shared = { points, slots, names, startMs, endMs, ticks, formatTick, formatTooltipTitle, revealKey: range };

    return (
        <>
            <EnterSection index={2}>
                <SeriesPanel
                    {...shared}
                    title="Speed"
                    unit="Mbps"
                    definitions={SPEED_SERIES_DEFS}
                    storageKey={SPEED_SERIES_KEY}
                    formatValue={formatMbpsValue}
                />
            </EnterSection>
            <EnterSection index={3}>
                <SeriesPanel
                    {...shared}
                    title="Latency"
                    unit="ms"
                    definitions={LATENCY_SERIES_DEFS}
                    storageKey={LATENCY_SERIES_KEY}
                    formatValue={formatMsValue}
                />
            </EnterSection>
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
    selectedServers,
    points,
}: Readonly<DashboardProps>) {
    const { auth } = usePage<SharedAuthProps>().props;
    const isAdmin = auth?.user?.role === 'admin';
    const reduceMotion = useReducedMotion() ?? false;

    // usePoll keeps the interval it was mounted with.
    useEffect(() => {
        const poll = router.poll(running ? 3_000 : 60_000);
        return () => poll.destroy();
    }, [running]);

    const [nowMs, setNowMs] = useState(() => Date.now());
    const [slots, setSlots] = useState<ServerSlots>(() => loadVisibleServers(servers));
    const [chosenServerId, setChosenServerId] = useState('');
    const [startingTest, setStartingTest] = useState(false);
    const [testError, setTestError] = useState<string | null>(null);

    useEffect(() => {
        setNowMs(Date.now());
    }, [points, nextTestAt, running, range, servers]);

    useEffect(() => {
        setSlots((current) => reconcileSlots(current, servers));
    }, [servers]);

    // A message is about the state before the change.
    useEffect(() => setTestError(null), [running]);

    const labels = useMemo(() => serverLabels(servers), [servers]);
    // A single server needs no name.
    const names = useMemo(() => (labels.size > 1 ? labels : new Map<number, string>()), [labels]);

    const manualServerOptions = useMemo(() => {
        if (!selectedServers || selectedServers.length < 2) {
            return [];
        }
        return selectedServerOptions(selectedServers);
    }, [selectedServers]);

    const effectiveServerId = manualServerOptions.some((option) => option.value === chosenServerId)
        ? chosenServerId
        : '';

    const handleServerToggle = (serverId: number) => {
        const next = toggleServer(slots, serverId);
        saveVisibleServers(next);
        setSlots(next);
    };

    const handleStartTest = () => {
        setTestError(null);
        const payload = effectiveServerId === '' ? {} : { server_id: Number(effectiveServerId) };
        router.post('/tests', payload, {
            preserveState: true,
            preserveScroll: true,
            onStart: () => setStartingTest(true),
            onFinish: () => setStartingTest(false),
            onError: (errors) => {
                setTestError(errors.server_id ?? 'Could not start the test.');
            },
        });
    };

    const testControls = isAdmin ? (
        <ManualTestControls
            running={running}
            starting={startingTest}
            serverId={effectiveServerId}
            options={manualServerOptions}
            error={testError}
            onServerChange={(value) => {
                setTestError(null);
                setChosenServerId(value);
            }}
            onStart={handleStartTest}
        />
    ) : null;

    return (
        <>
            <Head title="Dashboard — Speedtest Monitor" />

            {failure ? (
                <FailureNotice date={formatDateTime(failure.started_at, timezone)} message={failure.error} />
            ) : null}

            <EnterSection index={0}>
                <LatestTestPanel
                    latest={latest}
                    running={running}
                    nextTestAt={nextTestAt}
                    timezone={timezone}
                    nowMs={nowMs}
                    reduceMotion={reduceMotion}
                    testControls={testControls}
                />
            </EnterSection>

            {latest ? (
                <>
                    <EnterSection index={1}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                {names.size > 0 ? (
                                    <ServerPicker names={names} slots={slots} onToggle={handleServerToggle} />
                                ) : null}
                            </div>
                            <SegmentedControl
                                label="Time range"
                                keepsPlace
                                className="w-full sm:w-auto"
                                items={[
                                    { href: dashboardHref('24h'), label: '24 hours', current: range === '24h' },
                                    { href: dashboardHref('week'), label: 'Week', current: range === 'week' },
                                    { href: dashboardHref('month'), label: 'Month', current: range === 'month' },
                                ]}
                            />
                        </div>
                    </EnterSection>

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
        </>
    );
}
