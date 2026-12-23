import { router } from '@inertiajs/react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { formatRetentionConfirmation } from '../lib/format';
import { Button } from './ui/Button';
import { GlassPanel } from './ui/GlassPanel';
import { Select } from './ui/Select';
import { TextField } from './ui/TextField';

export interface RetentionConfirmation {
    days: number;
    count: number;
}

export interface RetentionSettingsPanelProps {
    retentionDays: number | null;
    retentionConfirmation?: RetentionConfirmation | null;
}

const RETENTION_MODE_OPTIONS = [
    { value: 'keep', label: 'Keep everything' },
    { value: 'days', label: 'Delete results after a number of days' },
] as const;

export function RetentionSettingsPanel({ retentionDays, retentionConfirmation }: RetentionSettingsPanelProps) {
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

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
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

    return (
        <GlassPanel className="flex flex-col gap-5 p-4 md:p-5">
            <div className="flex flex-col gap-1">
                <h2 className="text-heading font-bold tracking-tight">Retention</h2>
                <p className="text-label text-ink-soft">
                    Choose whether to keep all results or delete older ones within an hour.
                </p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Select
                        label="Policy"
                        showLabel
                        value={mode}
                        options={RETENTION_MODE_OPTIONS}
                        onChange={(value) => {
                            setMode(value === 'days' ? 'days' : 'keep');
                            setConfirmation(null);
                            setError(null);
                            setSaved(false);
                        }}
                    />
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
                    <div className="flex flex-wrap items-center gap-3">
                        <Button type="submit" disabled={processing}>
                            {processing ? 'Saving…' : 'Save retention'}
                        </Button>
                        {saved ? (
                            <p role="status" className="text-label text-ink-soft">
                                Retention saved.
                            </p>
                        ) : null}
                    </div>
                )}
            </form>
        </GlassPanel>
    );
}
