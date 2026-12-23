import { Head } from '@inertiajs/react';
import { type RetentionConfirmation, RetentionSettingsPanel } from '../components/RetentionSettingsPanel';
import { ScheduleSettingsPanel, type ScheduleSummary } from '../components/ScheduleSettingsPanel';
import { type ListedServers, ServersSettingsPanel, type SettingsServerRow } from '../components/ServersSettingsPanel';
import { AppLayout } from '../layouts/AppLayout';

export interface SettingsProps {
    servers: SettingsServerRow[];
    maxServers: number;
    search: string;
    listedServers?: ListedServers;
    schedule: ScheduleSummary;
    retentionDays: number | null;
    timezone: string;
    retentionConfirmation?: RetentionConfirmation | null;
}

export default function Settings({
    servers,
    maxServers,
    search,
    listedServers,
    schedule,
    retentionDays,
    retentionConfirmation,
}: SettingsProps) {
    return (
        <AppLayout current="settings">
            <Head title="Settings — Speedtest Monitor" />
            <h1 className="sr-only">Settings</h1>

            <ServersSettingsPanel
                servers={servers}
                maxServers={maxServers}
                search={search}
                listedServers={listedServers}
            />
            <ScheduleSettingsPanel schedule={schedule} />
            <RetentionSettingsPanel retentionDays={retentionDays} retentionConfirmation={retentionConfirmation} />
        </AppLayout>
    );
}
