import type { ReactNode } from 'react';
import { GlassBar } from '../components/ui/GlassBar';
import { SegmentedControl } from '../components/ui/SegmentedControl';

export interface AppLayoutProps {
    current: 'dashboard' | 'history';
    status?: ReactNode;
    children: ReactNode;
}

export function AppLayout({ current, status, children }: AppLayoutProps) {
    return (
        <div className="page-shell flex flex-col gap-4 px-4 pt-4 pb-12">
            <GlassBar className="py-1.5 pr-1.5 pl-4 md:pl-5">
                <strong className="mr-auto whitespace-nowrap tracking-tight">
                    Speedtest<span className="hidden md:inline"> Monitor</span>
                </strong>
                {status ? (
                    <span className="hidden whitespace-nowrap text-label text-ink-soft md:inline">{status}</span>
                ) : null}
                <SegmentedControl
                    label="Pages"
                    items={[
                        { href: '/', label: 'Dashboard', current: current === 'dashboard' },
                        { href: '/results', label: 'History', current: current === 'history' },
                    ]}
                />
            </GlassBar>
            {status ? <p className="px-1 text-label text-ink-soft md:hidden">{status}</p> : null}
            <main className="flex flex-col gap-4">{children}</main>
        </div>
    );
}
