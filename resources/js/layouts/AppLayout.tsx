import { Form, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { GlassBar } from '../components/ui/GlassBar';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import type { AuthUser, SharedAuthProps } from '../types/auth';

export interface AppLayoutProps {
    current: 'dashboard' | 'history' | 'settings';
    status?: ReactNode;
    children: ReactNode;
}

function UserControls({ user, className }: Readonly<{ user: AuthUser; className?: string }>) {
    const classes = ['flex min-w-0 items-center gap-2', className ?? ''].filter(Boolean).join(' ');

    return (
        <div className={classes}>
            <span className="max-w-40 truncate text-label font-medium text-ink" title={user.username}>
                {user.username}
            </span>
            {user.role === 'admin' ? <Badge>Admin</Badge> : null}
            <Form action="/logout" method="post" className="shrink-0">
                <Button type="submit" className="px-3.5 whitespace-nowrap">
                    Sign out
                </Button>
            </Form>
        </div>
    );
}

export function AppLayout({ current, status, children }: Readonly<AppLayoutProps>) {
    const { auth } = usePage<SharedAuthProps>().props;
    const user = auth?.user ?? null;
    const isAdmin = user?.role === 'admin';
    const navItems = [
        { href: '/', label: 'Dashboard', current: current === 'dashboard' },
        { href: '/results', label: 'History', current: current === 'history' },
        ...(isAdmin ? [{ href: '/settings', label: 'Settings', current: current === 'settings' }] : []),
    ];

    return (
        <div className="page-shell flex flex-col gap-4 px-4 pt-4 pb-12">
            <GlassBar className="p-1.5 sm:pl-4 md:pl-5">
                <strong className="mr-auto hidden whitespace-nowrap tracking-tight sm:inline">
                    Speedtest<span className="hidden md:inline"> Monitor</span>
                </strong>
                {status ? (
                    <span className="hidden whitespace-nowrap text-label text-ink-soft md:inline">{status}</span>
                ) : null}
                <SegmentedControl label="Pages" items={navItems} className="w-full sm:w-auto" />
                {user ? <UserControls user={user} className="hidden md:flex" /> : null}
            </GlassBar>
            {status || user ? (
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 md:hidden">
                    {status ? <p className="text-label text-ink-soft">{status}</p> : <span />}
                    {user ? <UserControls user={user} /> : null}
                </div>
            ) : null}
            <main className="flex flex-col gap-4">{children}</main>
        </div>
    );
}
