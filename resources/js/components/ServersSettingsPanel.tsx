import { router } from '@inertiajs/react';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import {
    type FocusEvent,
    type KeyboardEvent,
    type RefObject,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';
import { formatServer } from '../lib/dashboard';
import { createDebouncer, DATE_FILTER_DEBOUNCE_MS } from '../lib/dateFilter';
import { formatTestCount } from '../lib/format';
import { MOTION_DURATIONS, MOTION_EASE } from '../lib/motion';
import {
    buildPickerGroups,
    flattenSelectableIds,
    moveActiveIndex,
    type PickerGroup,
    type PickerOption,
    pickerStatusNote,
} from '../lib/serverPicker';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { GlassPanel } from './ui/GlassPanel';

export interface SettingsServerRow {
    id: number;
    name: string;
    location: string;
    country: string;
    selected: boolean;
    tests: number;
}

export interface ListedServerRow {
    id: number;
    name: string;
    location: string;
    country: string;
    distance_km: number;
    selected: boolean;
}

export interface ListedServers {
    available: boolean;
    servers: ListedServerRow[];
}

export interface ServersSettingsPanelProps {
    servers: SettingsServerRow[];
    maxServers: number;
    search: string;
    listedServers?: ListedServers;
}

function serverText(server: { id: number; name: string; location: string }): string {
    return `${formatServer(server)} (#${server.id})`;
}

function optionDetail(option: PickerOption): string {
    const place = [option.location, option.country].filter(Boolean).join(', ');
    const parts = [place, `#${option.id}`];
    if (option.distanceKm !== undefined) {
        parts.push(`${option.distanceKm} km`);
    }
    if (option.tests !== undefined && !option.selected) {
        parts.push(formatTestCount(option.tests));
    }
    return parts.filter(Boolean).join(' · ');
}

function optionAction(option: PickerOption, busy: boolean): string {
    if (option.selected) {
        return '✓ Selected';
    }
    return busy ? 'Adding…' : 'Add';
}

interface ComboboxOptionRowProps {
    option: PickerOption;
    optionId: string;
    isActive: boolean;
    busy: boolean;
    error: string | null;
    onSelect: (id: number) => void;
    onHover: (id: number) => void;
}

function ComboboxOptionRow({
    option,
    optionId,
    isActive,
    busy,
    error,
    onSelect,
    onHover,
}: Readonly<ComboboxOptionRowProps>) {
    const classes = [
        'flex w-full items-center justify-between gap-3 rounded-control px-3 py-2 text-left transition-colors',
        option.disabled ? 'cursor-default' : 'cursor-pointer hover:bg-glass-well',
        isActive ? 'bg-glass-well' : '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: the combobox input handles the keyboard through aria-activedescendant, so the option needs no key handler
        <div
            id={optionId}
            role="option"
            tabIndex={-1}
            aria-selected={isActive}
            aria-disabled={option.disabled || busy}
            onMouseEnter={() => {
                if (!option.disabled) {
                    onHover(option.id);
                }
            }}
            onMouseDown={(event) => {
                // Keep focus on the input while clicking an option.
                event.preventDefault();
            }}
            onClick={() => {
                if (!option.disabled && !busy) {
                    onSelect(option.id);
                }
            }}
            className={classes}
        >
            <span className="flex flex-col">
                <span className="text-label font-semibold text-ink">{option.name}</span>
                <span className="text-caption text-ink-soft">{optionDetail(option)}</span>
                {error ? (
                    <span role="alert" className="text-caption font-medium text-danger">
                        {error}
                    </span>
                ) : null}
            </span>
            <span
                className={
                    option.selected
                        ? 'shrink-0 text-label font-semibold text-ink-soft'
                        : 'shrink-0 text-label font-semibold text-accent'
                }
            >
                {optionAction(option, busy)}
            </span>
        </div>
    );
}

interface ComboboxListboxProps {
    listboxId: string;
    groups: readonly PickerGroup[];
    activeOptionId: number | null;
    busyId: number | null;
    statusNote: string | null;
    errorFor: (id: number) => string | null;
    onSelect: (id: number) => void;
    onHover: (id: number) => void;
    onClose: () => void;
    listboxRef: RefObject<HTMLDivElement | null>;
}

function ComboboxListbox({
    listboxId,
    groups,
    activeOptionId,
    busyId,
    statusNote,
    errorFor,
    onSelect,
    onHover,
    onClose,
    listboxRef,
}: Readonly<ComboboxListboxProps>) {
    const reduceMotion = useReducedMotion() ?? false;

    return (
        <m.div
            ref={listboxRef}
            initial={reduceMotion ? false : { opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={
                reduceMotion ? { duration: 0 } : { duration: MOTION_DURATIONS.popover, ease: MOTION_EASE.popover }
            }
            className="absolute right-0 left-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-panel border border-rim bg-glass-popover p-2 shadow-bar"
        >
            <div id={listboxId} role="listbox" aria-label="Server suggestions">
                {groups.map((group) => {
                    const labelId = `${listboxId}-group-${group.id}`;
                    return (
                        <fieldset key={group.id} aria-labelledby={labelId} className="m-0 border-0 p-0">
                            <p id={labelId} className="px-3 pt-2 pb-1 text-caption font-semibold text-ink-soft">
                                {group.title}
                            </p>
                            {group.items.map((option) => (
                                <ComboboxOptionRow
                                    key={`${group.id}-${option.id}`}
                                    option={option}
                                    optionId={`${listboxId}-opt-${option.id}`}
                                    isActive={activeOptionId === option.id}
                                    busy={busyId === option.id}
                                    error={errorFor(option.id)}
                                    onSelect={onSelect}
                                    onHover={onHover}
                                />
                            ))}
                        </fieldset>
                    );
                })}
            </div>

            <div className="flex items-center justify-between gap-2 px-3 pt-2 pb-1">
                <output className="text-caption text-ink-soft">{statusNote ?? 'Closest first'}</output>
                <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={onClose}
                    className="min-h-8 text-label font-semibold text-ink hover:text-accent"
                >
                    Close
                </button>
            </div>
        </m.div>
    );
}

interface SelectedServerListProps {
    selected: readonly SettingsServerRow[];
    busyId: number | null;
    errorFor: (id: number) => string | null;
    onRemove: (id: number) => void;
    reduceMotion: boolean;
}

function SelectedServerList({ selected, busyId, errorFor, onRemove, reduceMotion }: Readonly<SelectedServerListProps>) {
    if (selected.length === 0) {
        return (
            <p className="mt-4 border-t border-hairline pt-4 text-label text-ink-soft">
                No server selected. Ookla chooses the server for each test.
            </p>
        );
    }

    return (
        <ul className="mt-4">
            <AnimatePresence initial={false}>
                {selected.map((server) => {
                    const error = errorFor(server.id);
                    return (
                        <m.li
                            key={server.id}
                            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={reduceMotion ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -6 }}
                            transition={
                                reduceMotion
                                    ? { duration: 0 }
                                    : { duration: MOTION_DURATIONS.chip, ease: MOTION_EASE.enter }
                            }
                            className="flex items-center justify-between gap-3 border-t border-hairline py-3"
                        >
                            <div className="flex flex-col">
                                <span className="text-label font-semibold text-ink">{server.name}</span>
                                <span className="text-caption text-ink-soft">
                                    {[server.location, `#${server.id}`].filter(Boolean).join(' · ')}
                                </span>
                                {error ? (
                                    <span role="alert" className="text-caption font-medium text-danger">
                                        {error}
                                    </span>
                                ) : null}
                            </div>
                            <Button
                                aria-label={`Remove ${serverText(server)}`}
                                disabled={busyId !== null}
                                onClick={() => onRemove(server.id)}
                            >
                                {busyId === server.id ? 'Removing…' : 'Remove'}
                            </Button>
                        </m.li>
                    );
                })}
            </AnimatePresence>
        </ul>
    );
}

export function ServersSettingsPanel({
    servers,
    maxServers,
    search,
    listedServers,
}: Readonly<ServersSettingsPanelProps>) {
    const reduceMotion = useReducedMotion() ?? false;
    const listboxId = useId();
    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const listboxRef = useRef<HTMLDivElement | null>(null);

    const [searchText, setSearchText] = useState(search);
    const [open, setOpen] = useState(false);
    const [requesting, setRequesting] = useState(false);
    const [activeOptionId, setActiveOptionId] = useState<number | null>(null);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [failure, setFailure] = useState<{ id: number; message: string } | null>(null);
    const [searchFailed, setSearchFailed] = useState(false);
    const [savedMessage, setSavedMessage] = useState<string | null>(null);

    const cancelSearchRef = useRef<{ cancel: () => void } | null>(null);
    const searchIdRef = useRef(0);
    const debouncerRef = useRef<ReturnType<typeof createDebouncer<string>> | null>(null);
    if (!debouncerRef.current) {
        debouncerRef.current = createDebouncer((rawValue: string) => {
            const trimmed = rawValue.trim().slice(0, 50);
            cancelSearchRef.current?.cancel();
            const requestId = searchIdRef.current + 1;
            searchIdRef.current = requestId;
            setRequesting(true);
            setSearchFailed(false);
            const markFailed = () => {
                if (searchIdRef.current === requestId) {
                    setSearchFailed(true);
                }
                return false;
            };
            router.get('/settings', trimmed === '' ? {} : { search: trimmed }, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                only: ['search', 'listedServers'],
                onCancelToken: (token) => {
                    cancelSearchRef.current = token;
                },
                onHttpException: markFailed,
                onNetworkError: markFailed,
                onFinish: () => {
                    setRequesting(false);
                },
            });
        }, DATE_FILTER_DEBOUNCE_MS);
    }

    useEffect(() => {
        return () => {
            debouncerRef.current?.cancel();
            cancelSearchRef.current?.cancel();
        };
    }, []);

    useEffect(() => {
        if (!open) {
            return;
        }
        const handleOutside = (event: MouseEvent | TouchEvent) => {
            const target = event.target as Node | null;
            if (target && !wrapperRef.current?.contains(target)) {
                setOpen(false);
                setActiveOptionId(null);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('touchstart', handleOutside);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('touchstart', handleOutside);
        };
    }, [open]);

    const selected = useMemo(() => servers.filter((server) => server.selected), [servers]);
    const selectedIds = useMemo(() => new Set(selected.map((server) => server.id)), [selected]);
    const atLimit = selected.length >= maxServers;
    const isStaleSearch = searchText.trim() !== search.trim();
    const searching = requesting || isStaleSearch;

    const groups = useMemo(
        () =>
            buildPickerGroups({
                history: servers,
                ookla: searchFailed ? undefined : listedServers,
                query: searchText,
                selectedIds,
                searching,
                atLimit,
            }),
        [servers, listedServers, searchText, selectedIds, searchFailed, searching, atLimit],
    );

    const selectableIds = useMemo(() => flattenSelectableIds(groups), [groups]);
    const totalItems = useMemo(() => groups.reduce((sum, group) => sum + group.items.length, 0), [groups]);
    const statusNote = pickerStatusNote({
        atLimit,
        maxServers,
        searchFailed,
        searching,
        ookla: listedServers,
        totalItems,
    });

    const activeIndex = activeOptionId === null ? -1 : selectableIds.indexOf(activeOptionId);
    const activeDomId = open && activeIndex >= 0 ? `${listboxId}-opt-${selectableIds[activeIndex]}` : undefined;

    useEffect(() => {
        if (!activeDomId || !listboxRef.current) {
            return;
        }
        const el = listboxRef.current.querySelector<HTMLElement>(`#${CSS.escape(activeDomId)}`);
        el?.scrollIntoView({ block: 'nearest' });
    }, [activeDomId]);

    const errorFor = (id: number) => (failure?.id === id ? failure.message : null);
    const fieldError = failure !== null && !selectedIds.has(failure.id) && !open ? failure.message : null;

    const handleAdd = (serverId: number) => {
        if (atLimit || busyId !== null) {
            return;
        }
        setFailure(null);
        setSavedMessage(null);
        router.post(
            '/settings/servers',
            { id: serverId, search },
            {
                only: ['servers'],
                preserveState: true,
                preserveScroll: true,
                onStart: () => setBusyId(serverId),
                onFinish: () => setBusyId(null),
                onSuccess: () => {
                    setSavedMessage('Server added.');
                    setOpen(false);
                    setActiveOptionId(null);
                },
                onError: (errors) =>
                    setFailure({ id: serverId, message: errors.id ?? errors.search ?? 'Could not add the server.' }),
            },
        );
    };

    const handleRemove = (serverId: number) => {
        setFailure(null);
        setSavedMessage(null);
        router.delete(`/settings/servers/${serverId}`, {
            only: ['servers'],
            preserveState: true,
            preserveScroll: true,
            onStart: () => setBusyId(serverId),
            onFinish: () => setBusyId(null),
            onSuccess: () => setSavedMessage('Server removed.'),
            onError: (errors) => setFailure({ id: serverId, message: errors.id ?? 'Could not remove the server.' }),
        });
    };

    const closeListbox = () => {
        setOpen(false);
        setActiveOptionId(null);
    };

    const moveActiveOption = (delta: 1 | -1) => {
        setOpen(true);
        const nextIdx = moveActiveIndex(activeIndex, delta, selectableIds.length);
        setActiveOptionId(nextIdx >= 0 ? selectableIds[nextIdx] : null);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Escape' && open) {
            event.preventDefault();
            closeListbox();
            return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            moveActiveOption(event.key === 'ArrowDown' ? 1 : -1);
            return;
        }
        if (event.key === 'Enter') {
            event.preventDefault();
            if (open && activeIndex >= 0) {
                handleAdd(selectableIds[activeIndex]);
            }
        }
    };

    const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
        const next = event.relatedTarget as Node | null;
        if (!next || !wrapperRef.current?.contains(next)) {
            closeListbox();
        }
    };

    return (
        <section className="settings-section relative z-1" aria-labelledby="settings-servers-heading">
            <header className="flex flex-col gap-1.5 md:pt-4">
                <h2 id="settings-servers-heading" className="text-heading font-bold tracking-tight text-ink">
                    Servers
                </h2>
                <p className="text-label text-ink-soft">
                    Scheduled tests use one of these. With none selected, Ookla chooses.
                </p>
            </header>

            <GlassPanel className="p-4 md:p-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-label font-semibold text-ink">Add a server</h3>
                    <Badge tone="well">
                        <span className="tabular-nums">
                            {selected.length} of {maxServers} selected
                        </span>
                    </Badge>
                </div>

                <div ref={wrapperRef} className="relative">
                    <label className="relative block">
                        <span className="sr-only">City or provider</span>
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
                            type="text"
                            role="combobox"
                            aria-autocomplete="list"
                            aria-expanded={open}
                            aria-controls={listboxId}
                            aria-activedescendant={activeDomId}
                            aria-label="City or provider"
                            maxLength={50}
                            value={searchText}
                            placeholder="City or provider, e.g. Quito"
                            onFocus={() => setOpen(true)}
                            onBlur={handleBlur}
                            onClick={() => setOpen(true)}
                            onKeyDown={handleKeyDown}
                            onChange={(event) => {
                                const next = event.target.value;
                                setSearchText(next);
                                setActiveOptionId(null);
                                setOpen(true);
                                debouncerRef.current?.schedule(next);
                            }}
                            className="min-h-11 w-full rounded-control border border-hairline bg-glass-well py-0 pr-4 pl-10 text-label text-ink placeholder:text-ink-soft focus:border-accent"
                        />
                    </label>

                    <AnimatePresence>
                        {open ? (
                            <ComboboxListbox
                                listboxId={listboxId}
                                groups={groups}
                                activeOptionId={activeIndex >= 0 ? selectableIds[activeIndex] : null}
                                busyId={busyId}
                                statusNote={statusNote}
                                errorFor={errorFor}
                                onSelect={handleAdd}
                                onHover={(id) => setActiveOptionId(id)}
                                onClose={() => {
                                    setOpen(false);
                                    setActiveOptionId(null);
                                }}
                                listboxRef={listboxRef}
                            />
                        ) : null}
                    </AnimatePresence>
                </div>

                {fieldError ? (
                    <p role="alert" className="mt-2 text-caption font-medium text-danger">
                        {fieldError}
                    </p>
                ) : null}
                {savedMessage ? <output className="mt-2 block text-label text-ink-soft">{savedMessage}</output> : null}

                <SelectedServerList
                    selected={selected}
                    busyId={busyId}
                    errorFor={errorFor}
                    onRemove={handleRemove}
                    reduceMotion={reduceMotion}
                />
            </GlassPanel>
        </section>
    );
}
