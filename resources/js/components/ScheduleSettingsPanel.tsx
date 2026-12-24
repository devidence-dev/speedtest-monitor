import { router } from '@inertiajs/react';
import { type SubmitEvent, useMemo, useState } from 'react';
import { formatBytes, formatDateTime, formatTestCount } from '../lib/format';
import {
    buildTimeZoneOptions,
    CUSTOM_SCHEDULE,
    isScheduleDirty,
    presetForExpression,
    SCHEDULE_SELECT_OPTIONS,
} from '../lib/schedule';
import { Button } from './ui/Button';
import { GlassPanel } from './ui/GlassPanel';
import { Select } from './ui/Select';
import { TextField } from './ui/TextField';

export interface ScheduleSummary {
    expression: string;
    timezone: string;
    next: string[];
    tests_per_month: number;
    bytes_per_month: number | null;
}

export interface ScheduleSettingsPanelProps {
    schedule: ScheduleSummary;
}

export function ScheduleSettingsPanel({ schedule }: Readonly<ScheduleSettingsPanelProps>) {
    const [preset, setPreset] = useState(() => presetForExpression(schedule.expression));
    const [customExpression, setCustomExpression] = useState(() => schedule.expression);
    const [timezone, setTimezone] = useState(() => schedule.timezone);
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<{ expression?: string; timezone?: string }>({});
    const [saved, setSaved] = useState(false);

    const timeZoneOptions = useMemo(() => buildTimeZoneOptions(schedule.timezone), [schedule.timezone]);

    const currentExpression = preset === CUSTOM_SCHEDULE ? customExpression : preset;
    const isDirty = isScheduleDirty(currentExpression, timezone, schedule.expression, schedule.timezone);

    const handlePresetChange = (value: string) => {
        setSaved(false);
        setErrors({});
        if (value === CUSTOM_SCHEDULE && preset !== CUSTOM_SCHEDULE) {
            setCustomExpression(preset);
        }
        setPreset(value);
    };

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!isDirty || processing) {
            return;
        }
        setSaved(false);
        setErrors({});
        router.put(
            '/settings/schedule',
            { expression: currentExpression, timezone },
            {
                only: ['schedule'],
                preserveState: true,
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => setSaved(true),
                onError: (serverErrors) => {
                    setErrors({
                        expression: serverErrors.expression,
                        timezone: serverErrors.timezone,
                    });
                },
            },
        );
    };

    const nextTestsText =
        schedule.next.length === 0
            ? 'No test scheduled'
            : schedule.next.map((instant) => formatDateTime(instant, schedule.timezone)).join(' · ');

    let noteText = '';
    if (isDirty) {
        noteText = 'Unsaved changes. The figures describe the saved schedule.';
    } else if (saved) {
        noteText = 'Schedule saved.';
    }

    return (
        <section className="settings-section border-t border-hairline pt-5" aria-labelledby="settings-schedule-heading">
            <header className="flex flex-col gap-1.5 md:pt-4">
                <h2 id="settings-schedule-heading" className="text-heading font-bold tracking-tight text-ink">
                    Schedule
                </h2>
                <p className="text-label text-ink-soft">When automatic tests run, and in which time zone.</p>
            </header>

            <GlassPanel className="p-4 md:p-5">
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <Select
                            label="Frequency"
                            showLabel
                            value={preset}
                            options={SCHEDULE_SELECT_OPTIONS}
                            error={preset !== CUSTOM_SCHEDULE ? errors.expression : undefined}
                            onChange={handlePresetChange}
                        />
                        <Select
                            label="Time zone"
                            showLabel
                            value={timezone}
                            options={timeZoneOptions}
                            error={errors.timezone}
                            onChange={(value) => {
                                setSaved(false);
                                setErrors((current) => ({ ...current, timezone: undefined }));
                                setTimezone(value);
                            }}
                        />
                    </div>

                    {preset === CUSTOM_SCHEDULE ? (
                        <TextField
                            label="Cron expression"
                            value={customExpression}
                            placeholder="0 * * * *"
                            hint="Five fields: minute, hour, day, month, weekday."
                            error={errors.expression}
                            onChange={(event) => {
                                setSaved(false);
                                setErrors((current) => ({ ...current, expression: undefined }));
                                setCustomExpression(event.target.value);
                            }}
                        />
                    ) : null}

                    <dl className="grid grid-cols-1 gap-4 rounded-control bg-glass-well p-3.5 md:grid-cols-4">
                        <div className="md:col-span-2">
                            <dt className="text-caption text-ink-soft">Next tests ({schedule.timezone})</dt>
                            <dd className="text-label font-semibold text-ink">{nextTestsText}</dd>
                        </div>
                        <div>
                            <dt className="text-caption text-ink-soft">In 30 days</dt>
                            <dd className="text-label font-semibold tabular-nums text-ink">
                                {formatTestCount(schedule.tests_per_month)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-caption text-ink-soft">Traffic</dt>
                            <dd className="text-label font-semibold tabular-nums text-ink">
                                {schedule.bytes_per_month !== null ? formatBytes(schedule.bytes_per_month) : '—'}
                            </dd>
                        </div>
                    </dl>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <output className="block text-label text-ink-soft">{noteText}</output>
                        <Button type="submit" tone="primary" disabled={processing || !isDirty}>
                            {processing ? 'Saving…' : 'Save schedule'}
                        </Button>
                    </div>
                </form>
            </GlassPanel>
        </section>
    );
}
