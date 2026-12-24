export interface OptionItem {
    value: string;
    label: string;
}

export const CUSTOM_SCHEDULE = 'custom';

export interface SchedulePreset {
    value: string;
    label: string;
}

export const SCHEDULE_PRESETS: readonly SchedulePreset[] = [
    { value: '', label: 'Off' },
    { value: '*/30 * * * *', label: 'Every 30 minutes' },
    { value: '0 * * * *', label: 'Every hour' },
    { value: '0 */3 * * *', label: 'Every 3 hours' },
    { value: '0 */6 * * *', label: 'Every 6 hours' },
    { value: '0 0 * * *', label: 'Every day at midnight' },
];

export const SCHEDULE_SELECT_OPTIONS: readonly OptionItem[] = [
    ...SCHEDULE_PRESETS,
    { value: CUSTOM_SCHEDULE, label: 'Custom' },
];

export function presetForExpression(expression: string): string {
    const trimmed = expression.trim();
    const match = SCHEDULE_PRESETS.find((preset) => preset.value === trimmed);
    return match ? match.value : CUSTOM_SCHEDULE;
}

export function buildTimeZoneOptions(savedTimeZone: string, supported?: readonly string[]): OptionItem[] {
    const raw = supported ?? (typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []);
    const zones = new Set<string>(raw);
    zones.add('UTC');
    if (savedTimeZone.trim() !== '') {
        zones.add(savedTimeZone.trim());
    }
    return [...zones].sort((a, b) => a.localeCompare(b)).map((zone) => ({ value: zone, label: zone }));
}

export function isScheduleDirty(
    currentExpression: string,
    currentTimezone: string,
    savedExpression: string,
    savedTimezone: string,
): boolean {
    return currentExpression.trim() !== savedExpression || currentTimezone !== savedTimezone;
}

export function isRetentionDirty(mode: 'keep' | 'days', daysText: string, savedDays: number | null): boolean {
    if (mode === 'keep') {
        return savedDays !== null;
    }
    if (savedDays === null) {
        return true;
    }
    return daysText.trim() !== String(savedDays);
}
