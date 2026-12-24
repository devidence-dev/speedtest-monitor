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
import { createDebouncer, DATE_FILTER_DEBOUNCE_MS } from '../lib/dateFilter';
import { formatProviderName, formatTestCount } from '../lib/format';
import { MOTION_DURATIONS, MOTION_EASE, presenceMotion } from '../lib/motion';
import {
    buildPickerGroups,
    flattenSelectableIds,
    moveActiveIndex,
    type PickerGroup,
    type PickerOption,
    pickerStatusNote,
} from '../lib/serverPicker';
import type { ListedServers, SettingsServerRow } from '../types/settings';
import { FieldError } from './ui/FieldError';
import { SearchField } from './ui/SearchField';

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
        'flex w-full items-center justify-between gap-3 rounded-control px-3 py-2 text-left transition-colors hover:bg-glass-hover',
        option.disabled ? 'cursor-default' : 'cursor-pointer',
        isActive ? 'popover-option-active' : '',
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
                <span
                    className={
                        option.selected ? 'text-label font-semibold text-accent' : 'text-label font-semibold text-ink'
                    }
                >
                    {formatProviderName(option.name)}
                </span>
                <span className="text-caption text-ink-soft">{optionDetail(option)}</span>
                {error ? <FieldError>{error}</FieldError> : null}
            </span>
            <span className="shrink-0 text-label font-semibold text-accent">{optionAction(option, busy)}</span>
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
            {...presenceMotion(reduceMotion, {
                enter: { y: -4, scale: 0.98 },
                leave: { y: -4, scale: 0.98 },
                duration: MOTION_DURATIONS.popover,
                ease: MOTION_EASE.popover,
            })}
            className="glass-popover absolute right-0 left-0 top-full mt-2 overflow-hidden rounded-panel"
        >
            <div
                ref={listboxRef}
                id={listboxId}
                role="listbox"
                aria-label="Server suggestions"
                className="popover-scroll max-h-80 overflow-y-auto p-2"
            >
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

            <div className="flex items-center justify-between gap-2 border-t border-hairline px-4 py-2">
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

export interface ServerComboboxProps {
    servers: readonly SettingsServerRow[];
    listedServers?: ListedServers;
    search: string;
    selectedIds: ReadonlySet<number>;
    atLimit: boolean;
    maxServers: number;
    busyId: number | null;
    errorFor: (id: number) => string | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onAdd: (serverId: number) => void;
}

export function ServerCombobox({
    servers,
    listedServers,
    search,
    selectedIds,
    atLimit,
    maxServers,
    busyId,
    errorFor,
    open,
    onOpenChange,
    onAdd,
}: Readonly<ServerComboboxProps>) {
    const listboxId = useId();
    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const listboxRef = useRef<HTMLDivElement | null>(null);

    const [searchText, setSearchText] = useState(search);
    const [requesting, setRequesting] = useState(false);
    const [activeOptionId, setActiveOptionId] = useState<number | null>(null);
    const [searchFailed, setSearchFailed] = useState(false);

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
                onOpenChange(false);
                setActiveOptionId(null);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('touchstart', handleOutside);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('touchstart', handleOutside);
        };
    }, [open, onOpenChange]);

    // A list that closes, for any reason, forgets its active option.
    useEffect(() => {
        if (!open) {
            setActiveOptionId(null);
        }
    }, [open]);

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
        const container = listboxRef.current;
        if (!activeDomId || !container) {
            return;
        }
        const el = container.querySelector<HTMLElement>(`#${CSS.escape(activeDomId)}`);
        if (!el) {
            return;
        }
        const containerRect = container.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        if (elRect.top < containerRect.top) {
            container.scrollTop -= containerRect.top - elRect.top;
        } else if (elRect.bottom > containerRect.bottom) {
            container.scrollTop += elRect.bottom - containerRect.bottom;
        }
    }, [activeDomId]);

    const closeListbox = () => {
        onOpenChange(false);
        setActiveOptionId(null);
    };

    const moveActiveOption = (delta: 1 | -1) => {
        onOpenChange(true);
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
                onAdd(selectableIds[activeIndex]);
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
        <div ref={wrapperRef} className="relative">
            <SearchField
                label="City or provider"
                type="text"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={open}
                aria-controls={listboxId}
                aria-activedescendant={activeDomId}
                maxLength={50}
                value={searchText}
                placeholder="City or provider, e.g. Quito"
                onFocus={() => onOpenChange(true)}
                onBlur={handleBlur}
                onClick={() => onOpenChange(true)}
                onKeyDown={handleKeyDown}
                onChange={(event) => {
                    const next = event.target.value;
                    setSearchText(next);
                    setActiveOptionId(null);
                    onOpenChange(true);
                    debouncerRef.current?.schedule(next);
                }}
            />

            <AnimatePresence>
                {open ? (
                    <ComboboxListbox
                        listboxId={listboxId}
                        groups={groups}
                        activeOptionId={activeIndex >= 0 ? selectableIds[activeIndex] : null}
                        busyId={busyId}
                        statusNote={statusNote}
                        errorFor={errorFor}
                        onSelect={onAdd}
                        onHover={(id) => setActiveOptionId(id)}
                        onClose={closeListbox}
                        listboxRef={listboxRef}
                    />
                ) : null}
            </AnimatePresence>
        </div>
    );
}
