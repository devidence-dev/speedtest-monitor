import { router } from '@inertiajs/react';
import { type SubmitEvent, useEffect, useRef, useState } from 'react';
import { formatRetentionConfirmation } from '../lib/format';
import { isRetentionDirty } from '../lib/schedule';
import { Button } from './ui/Button';
import { GlassPanel } from './ui/GlassPanel';
import { SegmentedControl } from './ui/SegmentedControl';
import { TextField } from './ui/TextField';

export interface RetentionConfirmation {
    days: number;
    count: number;
}

export interface RetentionSettingsPanelProps {
    retentionDays: number | null;
    retentionConfirmation?: RetentionConfirmation | null;
}

export function RetentionSettingsPanel({
    retentionDays,
    retentionConfirmation,
}: Readonly<RetentionSettingsPanelProps>) {
    const [mode, setMode] = useState<'keep' | 'days'>(() => (retentionDays === null ? 'keep' : 'days'));
    const [daysText, setDaysText] = useState(() => (retentionDays === null ? '90' : String(retentionDays)));
    const [confirmation, setConfirmation] = useState<RetentionConfirmation | null>(retentionConfirmation ?? null);
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saved, setSaved] = useState(false);

    const noticeRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (confirmation) {
            noticeRef.current?.focus();
        }
    }, [confirmation]);

    const isDirty = isRetentionDirty(mode, daysText, retentionDays);

    const submit = (payload: { days: number | null; confirmed_count?: number }) => {
        setSaved(false);
        setError(null);
        router.put('/settings/retention', payload, {
            only: ['retentionDays', 'retentionConfirmation', 'servers', 'schedule'],
            preserveState: true,
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onSuccess: (page) => {
                const next = (page.props.retentionConfirmation ?? null) as RetentionConfirmation | null;
                setConfirmation(next);
                setSaved(next === null);
            },
            onError: (serverErrors) => {
                setError(serverErrors.days ?? serverErrors.confirmed_count ?? 'Could not save retention.');
            },
        });
    };

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!isDirty || processing) {
            return;
        }
        if (mode === 'keep') {
            submit({ days: null });
            return;
        }
        submit({ days: Number(daysText) });
    };

    const handleConfirm = () => {
        if (!confirmation) {
            return;
        }
        submit({ days: confirmation.days, confirmed_count: confirmation.count });
    };

    let noteText = '';
    if (saved) {
        noteText = 'Retention saved.';
    } else if (mode === 'days') {
        noteText = 'You confirm the exact number before anything is deleted.';
    }

    return (
        <section
            className="settings-section border-t border-hairline pt-5"
            aria-labelledby="settings-retention-heading"
        >
            <header className="flex flex-col gap-1.5 md:pt-4">
                <h2 id="settings-retention-heading" className="text-heading font-bold tracking-tight text-ink">
                    Retention
                </h2>
                <p className="text-label text-ink-soft">
                    How long results are kept. Older ones are deleted within an hour.
                </p>
            </header>

            <GlassPanel className="p-4 md:p-5">
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-start gap-4">
                        <div className="flex w-full flex-col gap-1.5 sm:w-80">
                            <span className="text-label font-semibold text-ink" aria-hidden="true">
                                Policy
                            </span>
                            <SegmentedControl
                                label="Policy"
                                items={[
                                    { value: 'keep', label: 'Keep everything', current: mode === 'keep' },
                                    { value: 'days', label: 'Delete old', current: mode === 'days' },
                                ]}
                                onSelect={(value) => {
                                    setMode(value === 'days' ? 'days' : 'keep');
                                    setConfirmation(null);
                                    setError(null);
                                    setSaved(false);
                                }}
                            />
                        </div>

                        {mode === 'days' ? (
                            <TextField
                                label="Days to keep"
                                type="number"
                                min={1}
                                max={3650}
                                step={1}
                                value={daysText}
                                hint="Between 1 and 3650 days."
                                error={error ?? undefined}
                                wrapperClassName="w-44"
                                onChange={(event) => {
                                    setDaysText(event.target.value);
                                    setConfirmation(null);
                                    setError(null);
                                    setSaved(false);
                                }}
                            />
                        ) : null}
                    </div>

                    {mode === 'keep' && error ? (
                        <p role="alert" className="text-caption font-medium text-danger">
                            {error}
                        </p>
                    ) : null}

                    {confirmation ? (
                        <div
                            ref={noticeRef}
                            role="alert"
                            tabIndex={-1}
                            className="flex flex-col gap-3 rounded-control border border-danger bg-glass-danger p-4"
                        >
                            <p className="text-label font-semibold text-danger">
                                {formatRetentionConfirmation(confirmation.count, confirmation.days)}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                                <Button tone="danger" disabled={processing} onClick={handleConfirm}>
                                    {processing ? 'Deleting…' : 'Delete and save'}
                                </Button>
                                <Button disabled={processing} onClick={() => setConfirmation(null)}>
                                    Cancel
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <output className="block text-label text-ink-soft">{noteText}</output>
                            <Button type="submit" tone="primary" disabled={processing || !isDirty}>
                                {processing ? 'Saving…' : 'Save retention'}
                            </Button>
                        </div>
                    )}
                </form>
            </GlassPanel>
        </section>
    );
}
