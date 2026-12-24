import { Head, Link, router } from '@inertiajs/react';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { useEffect, useRef, useState } from 'react';
import { Pagination } from '../../components/Pagination';
import { ResultsTable } from '../../components/ResultsTable';
import { Badge } from '../../components/ui/Badge';
import { EnterSection } from '../../components/ui/EnterSection';
import { GlassPanel } from '../../components/ui/GlassPanel';
import {
    createDebouncer,
    DATE_FILTER_DEBOUNCE_MS,
    dateFilterQuery,
    MAX_DATE_FILTER_LENGTH,
    normalizeDateFilter,
} from '../../lib/dateFilter';
import { formatTestCount } from '../../lib/format';
import { MOTION_DURATIONS, MOTION_EASE } from '../../lib/motion';
import type { Paginator, Result } from '../../types/result';

export interface ResultsIndexProps {
    results: Paginator<Result>;
    timezone: string;
    date: string;
    dateLabel: string | null;
}

interface ResultsBodyProps {
    results: Paginator<Result>;
    timezone: string;
    dateLabel: string | null;
}

function ResultsBody({ results, timezone, dateLabel }: Readonly<ResultsBodyProps>) {
    if (results.total === 0) {
        if (dateLabel !== null) {
            // A label is a day ("1 Jan 2020") or a month ("December 2026").
            const preposition = /^\d/.test(dateLabel) ? 'on' : 'in';
            return (
                <p className="text-ink-soft">
                    No tests {preposition} {dateLabel}.
                </p>
            );
        }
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

const INVALID_DATE_HINT = 'Keep typing: 23 Dec, 23/12, 2026-12-23, December';
const FILTER_FAILED_MESSAGE = 'Could not filter. Check the connection and type again.';

export default function Index({ results, timezone, date, dateLabel }: Readonly<ResultsIndexProps>) {
    const reduceMotion = useReducedMotion() ?? false;
    const [inputValue, setInputValue] = useState(date);
    const [filterFailed, setFilterFailed] = useState(false);
    const lastSentRef = useRef(date);
    const pendingRef = useRef(false);
    const requestIdRef = useRef(0);
    const activeCancelRef = useRef<{ cancel: () => void } | null>(null);

    const debouncerRef = useRef<ReturnType<typeof createDebouncer<string>> | null>(null);
    if (!debouncerRef.current) {
        debouncerRef.current = createDebouncer((rawValue: string) => {
            const normalized = normalizeDateFilter(rawValue);
            lastSentRef.current = normalized;
            pendingRef.current = false;
            activeCancelRef.current?.cancel();
            const requestId = requestIdRef.current + 1;
            requestIdRef.current = requestId;
            setFilterFailed(false);
            const markFailed = () => {
                if (requestIdRef.current === requestId) {
                    setFilterFailed(true);
                }
                return false;
            };

            router.get('/results', dateFilterQuery(normalized), {
                only: ['results', 'date', 'dateLabel'],
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onHttpException: markFailed,
                onNetworkError: markFailed,
                onCancelToken: (token) => {
                    activeCancelRef.current = token;
                },
                onFinish: () => {
                    if (requestIdRef.current === requestId) {
                        activeCancelRef.current = null;
                    }
                },
            });
        }, DATE_FILTER_DEBOUNCE_MS);
    }

    useEffect(() => {
        setFilterFailed(false);
        if (!pendingRef.current && date !== lastSentRef.current) {
            debouncerRef.current?.cancel();
            lastSentRef.current = date;
            setInputValue(date);
        }
    }, [date]);

    useEffect(() => {
        return () => {
            debouncerRef.current?.cancel();
            activeCancelRef.current?.cancel();
        };
    }, []);

    const handleChange = (value: string) => {
        const next = value.slice(0, MAX_DATE_FILTER_LENGTH);
        setInputValue(next);
        pendingRef.current = true;
        debouncerRef.current?.schedule(next);
    };

    let statusText = '';
    if (filterFailed) {
        statusText = FILTER_FAILED_MESSAGE;
    } else if (date !== '' && dateLabel === null) {
        statusText = INVALID_DATE_HINT;
    }

    return (
        <>
            <Head title="History — Speedtest Monitor" />

            <EnterSection index={0}>
                <GlassPanel className="p-4 md:p-5">
                    <div className="mb-3.5 flex flex-wrap items-start justify-between gap-3">
                        <div className="flex flex-col gap-2">
                            <h1 className="text-heading font-bold tracking-tight text-ink">History</h1>
                            <div className="flex min-h-7 flex-wrap items-center gap-1.5">
                                <Badge tone="well">
                                    <span className="tabular-nums">{formatTestCount(results.total)}</span>
                                </Badge>
                                <AnimatePresence initial={false}>
                                    {dateLabel ? (
                                        <m.span
                                            key={dateLabel}
                                            className="inline-flex"
                                            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={
                                                reduceMotion
                                                    ? { opacity: 0, transition: { duration: 0 } }
                                                    : { opacity: 0, y: -4 }
                                            }
                                            transition={
                                                reduceMotion
                                                    ? { duration: 0 }
                                                    : { duration: MOTION_DURATIONS.chip, ease: MOTION_EASE.enter }
                                            }
                                        >
                                            <Badge tone="well">{dateLabel}</Badge>
                                        </m.span>
                                    ) : null}
                                </AnimatePresence>
                            </div>
                        </div>

                        <div className="flex w-full flex-col gap-1.5 sm:w-80">
                            <label className="relative block">
                                <span className="sr-only">Filter by date</span>
                                <svg
                                    width="16"
                                    height="16"
                                    viewBox="0 0 16 16"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                    aria-hidden="true"
                                    className="pointer-events-none absolute top-3.5 left-3.5 text-ink-soft"
                                >
                                    <circle cx="7" cy="7" r="4.5" />
                                    <path d="M10.5 10.5L14 14" />
                                </svg>
                                <input
                                    type="search"
                                    value={inputValue}
                                    maxLength={MAX_DATE_FILTER_LENGTH}
                                    aria-label="Filter by date"
                                    placeholder="Filter by date: 23 Dec, yesterday…"
                                    onChange={(event) => handleChange(event.target.value)}
                                    className="min-h-11 w-full rounded-round border border-hairline bg-glass-well py-0 pr-4 pl-10 text-label text-ink placeholder:text-ink-soft focus:border-accent"
                                />
                            </label>
                            <output className="block min-h-5 pl-3.5 text-caption text-ink-soft">{statusText}</output>
                        </div>
                    </div>

                    <ResultsBody results={results} timezone={timezone} dateLabel={dateLabel} />
                </GlassPanel>
            </EnterSection>
        </>
    );
}
