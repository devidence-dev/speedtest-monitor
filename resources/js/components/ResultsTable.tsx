import { formatServer } from '../lib/dashboard';
import { formatDateTime, formatLatency, formatPercent, formatSpeed, UNKNOWN } from '../lib/format';
import type { Result } from '../types/result';
import { Badge } from './ui/Badge';

export interface ResultsTableProps {
    results: readonly Result[];
    timeZone: string;
}

function formatTrigger(trigger: Result['trigger']): string {
    return trigger === 'manual' ? 'Manual' : 'Scheduled';
}

function formatWithUnit(formatted: string, unit: string): string {
    return formatted === UNKNOWN ? formatted : `${formatted} ${unit}`;
}

function StatusBadge({ status }: Readonly<{ status: Result['status'] }>) {
    if (status === 'failed') {
        return <Badge tone="danger">! Failed</Badge>;
    }
    if (status === 'running') {
        return <Badge>Running</Badge>;
    }
    return <Badge>✓ Completed</Badge>;
}

function ResultRow({ result, timeZone }: Readonly<{ result: Result; timeZone: string }>) {
    return (
        <tr>
            <td className="border-b border-hairline py-2.5 pr-3">{formatDateTime(result.started_at, timeZone)}</td>
            <td className="border-b border-hairline py-2.5 pr-3">
                <StatusBadge status={result.status} />
            </td>
            <td className="border-b border-hairline py-2.5 pr-3">{formatTrigger(result.trigger)}</td>
            <td className="border-b border-hairline py-2.5 pr-3">{formatServer(result.server)}</td>
            {result.status === 'failed' ? (
                <td colSpan={5} className="whitespace-normal border-b border-hairline py-2.5 pr-3 text-ink-soft">
                    {result.error ?? '—'}
                </td>
            ) : (
                <>
                    <td className="border-b border-hairline py-2.5 pr-3 text-right">
                        {formatWithUnit(formatSpeed(result.download_bps), 'Mbps')}
                    </td>
                    <td className="border-b border-hairline py-2.5 pr-3 text-right">
                        {formatWithUnit(formatSpeed(result.upload_bps), 'Mbps')}
                    </td>
                    <td className="border-b border-hairline py-2.5 pr-3 text-right">
                        {formatWithUnit(formatLatency(result.ping_ms), 'ms')}
                    </td>
                    <td className="border-b border-hairline py-2.5 pr-3 text-right">
                        {formatWithUnit(formatLatency(result.ping_jitter_ms), 'ms')}
                    </td>
                    <td className="border-b border-hairline py-2.5 text-right">
                        {formatWithUnit(formatPercent(result.packet_loss), '%')}
                    </td>
                </>
            )}
        </tr>
    );
}

export function ResultsTable({ results, timeZone }: Readonly<ResultsTableProps>) {
    return (
        <div className="-mx-4 overflow-x-auto px-4 md:-mx-5 md:px-5">
            <table className="w-full border-collapse whitespace-nowrap text-label tabular-nums">
                <thead>
                    <tr>
                        <th className="border-b border-hairline py-2.5 pr-3 text-left font-medium text-ink-soft">
                            Date
                        </th>
                        <th className="border-b border-hairline py-2.5 pr-3 text-left font-medium text-ink-soft">
                            Status
                        </th>
                        <th className="border-b border-hairline py-2.5 pr-3 text-left font-medium text-ink-soft">
                            Trigger
                        </th>
                        <th className="border-b border-hairline py-2.5 pr-3 text-left font-medium text-ink-soft">
                            Server
                        </th>
                        <th className="border-b border-hairline py-2.5 pr-3 text-right font-medium text-ink-soft">
                            Download
                        </th>
                        <th className="border-b border-hairline py-2.5 pr-3 text-right font-medium text-ink-soft">
                            Upload
                        </th>
                        <th className="border-b border-hairline py-2.5 pr-3 text-right font-medium text-ink-soft">
                            Ping
                        </th>
                        <th className="border-b border-hairline py-2.5 pr-3 text-right font-medium text-ink-soft">
                            Jitter
                        </th>
                        <th className="border-b border-hairline py-2.5 text-right font-medium text-ink-soft">Loss</th>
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
