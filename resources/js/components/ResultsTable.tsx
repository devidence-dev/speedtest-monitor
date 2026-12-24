import { formatDateTime, formatLatency, formatPercent, formatProviderName, formatSpeed, UNKNOWN } from '../lib/format';
import type { Result } from '../types/result';
import { Badge } from './ui/Badge';
import { Dot } from './ui/Dot';

export interface ResultsTableProps {
    results: readonly Result[];
    timeZone: string;
}

function StatusBadge({ status }: Readonly<{ status: Result['status'] }>) {
    if (status === 'failed') {
        return (
            <Badge tone="danger">
                <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M6 2.5v4" />
                    <path d="M6 9.25h.01" />
                </svg>
                Failed
            </Badge>
        );
    }
    if (status === 'running') {
        return (
            <Badge>
                <Dot live />
                Running
            </Badge>
        );
    }
    return (
        <Badge tone="success">
            <svg
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="M2.5 6.25l2.25 2.25 4.75-5" />
            </svg>
            Completed
        </Badge>
    );
}

function MetricValue({
    formatted,
    unit,
    strong = false,
}: Readonly<{ formatted: string; unit: string; strong?: boolean }>) {
    if (formatted === UNKNOWN) {
        return <span className="text-ink-soft">{UNKNOWN}</span>;
    }
    return (
        <>
            <span className={strong ? 'font-semibold text-ink' : 'text-ink'}>{formatted}</span>{' '}
            <span className="font-normal text-ink-soft">{unit}</span>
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

function ResultRow({ result, timeZone }: Readonly<{ result: Result; timeZone: string }>) {
    const cellClass = `px-3.5 py-2.5 transition-colors group-hover:bg-glass-control-hover first:rounded-l-control first:pl-4 last:rounded-r-control last:pr-4`;

    return (
        <tr className="results-row group">
            <td className={`${cellClass} text-ink`}>{formatDateTime(result.started_at, timeZone)}</td>
            <td className={cellClass}>
                <StatusBadge status={result.status} />
            </td>
            <td className={`${cellClass} ${result.trigger === 'manual' ? 'text-ink' : 'text-ink-soft'}`}>
                {result.trigger === 'manual' ? 'Manual' : 'Scheduled'}
            </td>
            <td className={cellClass}>
                <ServerCell server={result.server} />
            </td>
            {result.status === 'failed' ? (
                <td colSpan={5} className={`${cellClass} whitespace-normal text-ink-soft`}>
                    {result.error ?? UNKNOWN}
                </td>
            ) : (
                <>
                    <td className={`${cellClass} text-right`}>
                        <MetricValue formatted={formatSpeed(result.download_bps)} unit="Mbps" strong />
                    </td>
                    <td className={`${cellClass} text-right`}>
                        <MetricValue formatted={formatSpeed(result.upload_bps)} unit="Mbps" strong />
                    </td>
                    <td className={`${cellClass} text-right`}>
                        <MetricValue formatted={formatLatency(result.ping_ms)} unit="ms" />
                    </td>
                    <td className={`${cellClass} text-right`}>
                        <MetricValue formatted={formatLatency(result.ping_jitter_ms)} unit="ms" />
                    </td>
                    <td className={`${cellClass} text-right`}>
                        <MetricValue formatted={formatPercent(result.packet_loss)} unit="%" />
                    </td>
                </>
            )}
        </tr>
    );
}

export function ResultsTable({ results, timeZone }: Readonly<ResultsTableProps>) {
    const headClass =
        'bg-glass-well px-3.5 py-2.5 text-caption font-medium text-ink-soft first:rounded-l-control first:pl-4 last:rounded-r-control last:pr-4';

    return (
        <div className="-mx-4 overflow-x-auto px-4 md:-mx-5 md:px-5">
            <table className="w-full border-separate border-spacing-0 whitespace-nowrap text-label tabular-nums">
                <thead>
                    <tr>
                        <th className={`${headClass} text-left`}>Date</th>
                        <th className={`${headClass} text-left`}>Status</th>
                        <th className={`${headClass} text-left`}>Trigger</th>
                        <th className={`${headClass} text-left`}>Server</th>
                        <th className={`${headClass} text-right`}>Download</th>
                        <th className={`${headClass} text-right`}>Upload</th>
                        <th className={`${headClass} text-right`}>Ping</th>
                        <th className={`${headClass} text-right`}>Jitter</th>
                        <th className={`${headClass} text-right`}>Loss</th>
                    </tr>
                </thead>
                <tbody>
                    {results.map((result) => (
                        <ResultRow key={result.id} result={result} timeZone={timeZone} />
                    ))}
                </tbody>
            </table>
        </div>
    );
}
