import { Head, Link } from '@inertiajs/react';
import { Pagination } from '../../components/Pagination';
import { ResultsTable } from '../../components/ResultsTable';
import { GlassPanel } from '../../components/ui/GlassPanel';
import { AppLayout } from '../../layouts/AppLayout';
import type { Paginator, Result } from '../../types/result';

export interface ResultsIndexProps {
    results: Paginator<Result>;
    timezone: string;
}

interface ResultsBodyProps {
    results: Paginator<Result>;
    timezone: string;
}

function ResultsBody({ results, timezone }: Readonly<ResultsBodyProps>) {
    if (results.total === 0) {
        return <p className="text-ink-soft">No results yet.</p>;
    }
    if (results.data.length === 0) {
        return (
            <p className="text-ink-soft">
                This page has no results.{' '}
                <Link href={results.first_page_url} className="text-accent underline underline-offset-4">
                    Go to the first page
                </Link>
                .
            </p>
        );
    }

    return (
        <>
            <ResultsTable results={results.data} timeZone={timezone} />
            <div className="mt-4">
                <Pagination
                    currentPage={results.current_page}
                    lastPage={results.last_page}
                    prevUrl={results.prev_page_url}
                    nextUrl={results.next_page_url}
                />
            </div>
        </>
    );
}

export default function Index({ results, timezone }: Readonly<ResultsIndexProps>) {
    return (
        <AppLayout current="history">
            <Head title="History — Speedtest Monitor" />

            <GlassPanel className="p-4 md:p-5">
                <h1 className="mb-4 text-heading font-bold tracking-tight">History</h1>

                <ResultsBody results={results} timezone={timezone} />
            </GlassPanel>
        </AppLayout>
    );
}
