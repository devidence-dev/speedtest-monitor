import { Head } from '@inertiajs/react';
import { type RetentionConfirmation, RetentionSettingsPanel } from '../components/RetentionSettingsPanel';
import { ScheduleSettingsPanel, type ScheduleSummary } from '../components/ScheduleSettingsPanel';
import { ServersSettingsPanel } from '../components/ServersSettingsPanel';
import { EnterSection } from '../components/ui/EnterSection';
import type { ListedServers, SettingsServerRow } from '../types/settings';

export interface SettingsProps {
    servers: SettingsServerRow[];
    maxServers: number;
    search: string;
    listedServers?: ListedServers;
    schedule: ScheduleSummary;
    retentionDays: number | null;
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
}: Readonly<SettingsProps>) {
    return (
        <div className="flex flex-col gap-6">
            <Head title="Settings — Speedtest Monitor" />
            <h1 className="pt-1 text-heading font-bold tracking-tight text-ink">Settings</h1>

            <EnterSection index={0}>
                <ServersSettingsPanel
                    servers={servers}
                    maxServers={maxServers}
                    search={search}
                    listedServers={listedServers}
                />
            </EnterSection>
            <EnterSection index={1}>
                <ScheduleSettingsPanel schedule={schedule} />
            </EnterSection>
            <EnterSection index={2}>
                <RetentionSettingsPanel retentionDays={retentionDays} retentionConfirmation={retentionConfirmation} />
            </EnterSection>
        </div>
    );
}
