import { formatLatency, formatPercent, formatProviderName, formatSpeed, formatTime, UNKNOWN } from '../lib/format';
import { groupByDay, shareOfMax } from '../lib/results';
import type { Result } from '../types/result';
import { Badge } from './ui/Badge';
import { Dot } from './ui/Dot';

export interface ResultsTableProps {
    results: readonly Result[];
    timeZone: string;
}

function StatusMark({ status }: Readonly<{ status: Result['status'] }>) {
    if (status === 'failed') {
        return (
            <span className="inline-flex items-center gap-1 text-caption font-semibold text-danger">
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 12 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="shrink-0"
                    aria-hidden="true"
                >
                    <path d="M6 2.5v4" />
                    <path d="M6 9.25h.01" />
                </svg>
                Failed
            </span>
        );
    }
    if (status === 'running') {
        return (
            <span className="inline-flex items-center gap-1.5 text-caption font-medium text-ink-soft">
                <Dot live />
                Running
            </span>
        );
    }
    return (
        <>
            <svg
                width="14"
                height="14"
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="shrink-0 text-success"
                aria-hidden="true"
            >
                <path d="M2.5 6.25l2.25 2.25 4.75-5" />
            </svg>
            <span className="sr-only">Completed</span>
        </>
    );
}

function SpeedCell({
    bps,
    maxBps,
    direction,
}: Readonly<{ bps: number | null; maxBps: number | null; direction: 'download' | 'upload' }>) {
    const formatted = formatSpeed(bps);
    if (formatted === UNKNOWN) {
        return <span className="text-ink-soft">{UNKNOWN}</span>;
    }

    const share = shareOfMax(bps, maxBps);
    const meterClass = direction === 'download' ? 'speed-meter-download' : 'speed-meter-upload';

    return (
        <span className={`speed-meter ${meterClass}`}>
            {share !== null ? (
                <span className="speed-meter-track" aria-hidden="true">
                    <span className="speed-meter-fill" style={{ width: `${share}%` }} />
                </span>
            ) : null}
            <span className="speed-meter-value">
                <span className="text-heading font-semibold tracking-tight text-ink">{formatted}</span>{' '}
                <span className="text-caption font-normal text-ink-soft">Mbps</span>
            </span>
        </span>
    );
}

function MetricValue({ formatted, unit }: Readonly<{ formatted: string; unit: string }>) {
    if (formatted === UNKNOWN) {
        return <span className="text-ink-soft">{UNKNOWN}</span>;
    }
    return (
        <>
            <span className="text-label text-ink">{formatted}</span>{' '}
            <span className="text-caption font-normal text-ink-soft">{unit}</span>
        </>
    );
}

function ServerCell({ server }: Readonly<{ server: Result['server'] }>) {
    if (server === null) {
        return <span className="text-ink-soft">{UNKNOWN}</span>;
    }
    return (
        <>
            <span className="text-ink">{formatProviderName(server.name)}</span>
            {server.location ? <span className="text-ink-soft">, {server.location}</span> : null}
        </>
    );
}

function maxMetric(results: readonly Result[], pick: (result: Result) => number | null): number | null {
    let max: number | null = null;
    for (const result of results) {
        const value = pick(result);
        if (value !== null && (max === null || value > max)) {
            max = value;
        }
    }
    return max;
}

interface ResultRowProps {
    result: Result;
    timeZone: string;
    maxDownload: number | null;
    maxUpload: number | null;
}

function ResultRow({ result, timeZone, maxDownload, maxUpload }: Readonly<ResultRowProps>) {
    return (
        <tr>
            <th scope="row">
                <span className="flex items-center gap-2.5">
                    <span className="font-semibold text-ink">{formatTime(result.started_at, timeZone)}</span>
                    <StatusMark status={result.status} />
                    {result.trigger === 'manual' ? <Badge tone="well">Manual</Badge> : null}
                </span>
            </th>
            <td>
                <ServerCell server={result.server} />
            </td>
            {result.status === 'failed' ? (
                <td colSpan={5} className="results-error">
                    {result.error ?? UNKNOWN}
                </td>
            ) : (
                <>
                    <td className="results-num">
                        <SpeedCell bps={result.download_bps} maxBps={maxDownload} direction="download" />
                    </td>
                    <td className="results-num">
                        <SpeedCell bps={result.upload_bps} maxBps={maxUpload} direction="upload" />
                    </td>
                    <td className="results-num">
                        <MetricValue formatted={formatLatency(result.ping_ms)} unit="ms" />
                    </td>
                    <td className="results-num">
                        <MetricValue formatted={formatLatency(result.ping_jitter_ms)} unit="ms" />
                    </td>
                    <td className="results-num">
                        <MetricValue formatted={formatPercent(result.packet_loss)} unit="%" />
                    </td>
                </>
            )}
        </tr>
    );
}

export function ResultsTable({ results, timeZone }: Readonly<ResultsTableProps>) {
    const groups = groupByDay(results, timeZone);
    const maxDownload = maxMetric(results, (result) => result.download_bps);
    const maxUpload = maxMetric(results, (result) => result.upload_bps);

    return (
        <div className="results-scroll">
            {groups.map((group) => (
                <table key={group.key} className="results-table">
                    <thead>
                        <tr>
                            <th scope="col" className="results-col-time">
                                {group.label}
                            </th>
                            <th scope="col" className="results-col-server">
                                Server
                            </th>
                            <th scope="col" className="results-col-download results-num">
                                Download
                            </th>
                            <th scope="col" className="results-col-upload results-num">
                                Upload
                            </th>
                            <th scope="col" className="results-col-metric results-num">
                                Ping
                            </th>
                            <th scope="col" className="results-col-metric results-num">
                                Jitter
                            </th>
                            <th scope="col" className="results-col-metric results-num">
                                Loss
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {group.results.map((result) => (
                            <ResultRow
                                key={result.id}
                                result={result}
                                timeZone={timeZone}
                                maxDownload={maxDownload}
                                maxUpload={maxUpload}
                            />
                        ))}
                    </tbody>
                </table>
            ))}
        </div>
    );
}
