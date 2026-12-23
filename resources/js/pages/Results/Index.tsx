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

export default function Index({ results, timezone }: ResultsIndexProps) {
    return (
        <AppLayout current="history">
            <Head title="History — Speedtest Monitor" />

            <GlassPanel className="p-4 md:p-5">
                <h1 className="mb-4 text-heading font-bold tracking-tight">History</h1>

                {results.total === 0 ? (
                    <p className="text-ink-soft">No results yet.</p>
                ) : results.data.length === 0 ? (
                    <p className="text-ink-soft">
                        This page has no results.{' '}
                        <Link href={results.first_page_url} className="text-accent underline underline-offset-4">
                            Go to the first page
                        </Link>
                        .
                    </p>
                ) : (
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
                )}
            </GlassPanel>
        </AppLayout>
    );
}
