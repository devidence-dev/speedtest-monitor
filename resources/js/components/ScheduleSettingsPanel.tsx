import { router } from '@inertiajs/react';
import { type FormEvent, useMemo, useState } from 'react';
import { formatBytes, formatDateTime, formatTestCount } from '../lib/format';
import { buildTimeZoneOptions, CUSTOM_SCHEDULE, presetForExpression, SCHEDULE_SELECT_OPTIONS } from '../lib/schedule';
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

export function ScheduleSettingsPanel({ schedule }: ScheduleSettingsPanelProps) {
    const [preset, setPreset] = useState(() => presetForExpression(schedule.expression));
    const [customExpression, setCustomExpression] = useState(() => schedule.expression);
    const [timezone, setTimezone] = useState(() => schedule.timezone);
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<{ expression?: string; timezone?: string }>({});
    const [saved, setSaved] = useState(false);

    const timeZoneOptions = useMemo(() => buildTimeZoneOptions(schedule.timezone), [schedule.timezone]);

    const currentExpression = preset === CUSTOM_SCHEDULE ? customExpression : preset;
    const isDirty = currentExpression.trim() !== schedule.expression || timezone !== schedule.timezone;

    const handlePresetChange = (value: string) => {
        setSaved(false);
        setErrors({});
        if (value === CUSTOM_SCHEDULE && preset !== CUSTOM_SCHEDULE) {
            setCustomExpression(preset);
        }
        setPreset(value);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSaved(false);
        setErrors({});
        router.put(
            '/settings/schedule',
            { expression: currentExpression, timezone },
            {
                only: ['schedule', 'timezone'],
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

    return (
        <GlassPanel className="flex flex-col gap-5 p-4 md:p-5">
            <div className="flex flex-col gap-1">
                <h2 className="text-heading font-bold tracking-tight">Schedule</h2>
                <p className="text-label text-ink-soft">Decide when automatic tests run and which time zone is used.</p>
            </div>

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

                <div className="flex flex-wrap items-center gap-3">
                    <Button type="submit" disabled={processing}>
                        {processing ? 'Saving…' : 'Save schedule'}
                    </Button>
                    {saved ? (
                        <p role="status" className="text-label text-ink-soft">
                            Schedule saved.
                        </p>
                    ) : null}
                </div>
            </form>

            <section
                aria-labelledby="saved-schedule-heading"
                className="flex flex-col gap-2 border-t border-hairline pt-4"
            >
                <h3 id="saved-schedule-heading" className="text-label font-semibold text-ink">
                    Saved schedule summary
                </h3>
                {isDirty ? (
                    <p className="text-caption text-ink-soft">
                        These figures describe the saved schedule, not your unsaved changes above.
                    </p>
                ) : null}
                {schedule.next.length === 0 ? (
                    <p className="text-label text-ink-soft">No test scheduled.</p>
                ) : (
                    <>
                        <div className="flex flex-col gap-1">
                            <p className="text-caption text-ink-soft">Next tests ({schedule.timezone}):</p>
                            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-label font-medium text-ink">
                                {schedule.next.map((instant) => (
                                    <li key={instant}>{formatDateTime(instant, schedule.timezone)}</li>
                                ))}
                            </ul>
                        </div>
                        <p className="text-label text-ink-soft">
                            In 30 days:{' '}
                            <span className="font-semibold text-ink">{formatTestCount(schedule.tests_per_month)}</span>
                            {schedule.bytes_per_month !== null ? (
                                <>
                                    {' '}
                                    and about{' '}
                                    <span className="font-semibold text-ink">
                                        {formatBytes(schedule.bytes_per_month)}
                                    </span>
                                </>
                            ) : null}
                            .
                        </p>
                    </>
                )}
            </section>
        </GlassPanel>
    );
}
