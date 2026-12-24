import { Form, usePage } from '@inertiajs/react';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { GlassBar } from '../components/ui/GlassBar';
import { Popover } from '../components/ui/Popover';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { ThemeSwitch } from '../components/ui/ThemeSwitch';
import { sectionFromPath } from '../lib/navigation';
import type { AuthUser, SharedAuthProps } from '../types/auth';

export interface AppLayoutProps {
    children: ReactNode;
}

function AccountMenu({ user, component }: Readonly<{ user: AuthUser; component: string }>) {
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const close = useCallback(() => setOpen(false), []);

    useEffect(() => {
        setOpen(false);
    }, [component]);

    const initial = user.username.trim().charAt(0).toUpperCase() || '?';

    return (
        <div className="relative shrink-0">
            <button
                ref={triggerRef}
                type="button"
                aria-label={`Account menu for ${user.username}`}
                aria-haspopup="dialog"
                aria-expanded={open}
                onClick={() => setOpen((current) => !current)}
                className="glass-control grid h-10 w-10 place-items-center rounded-round text-label font-semibold text-ink hover:bg-glass-control-hover"
            >
                {initial}
            </button>
            <Popover open={open} onClose={close} triggerRef={triggerRef} label="Account" className="w-56">
                <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-label font-semibold text-ink" title={user.username}>
                            {user.username}
                        </span>
                        {user.role === 'admin' ? <Badge tone="well">Admin</Badge> : null}
                    </div>
                    <Form action="/logout" method="post">
                        <Button type="submit" className="w-full">
                            Sign out
                        </Button>
                    </Form>
                </div>
            </Popover>
        </div>
    );
}

export function AppLayout({ children }: Readonly<AppLayoutProps>) {
    const page = usePage<SharedAuthProps>();
    const user = page.props.auth?.user ?? null;
    const isAdmin = user?.role === 'admin';
    const current = sectionFromPath(page.url);

    const navItems = [
        { href: '/', label: 'Dashboard', current: current === 'dashboard' },
        { href: '/results', label: 'History', current: current === 'history' },
        ...(isAdmin ? [{ href: '/settings', label: 'Settings', current: current === 'settings' }] : []),
    ];

    return (
        <div className="page-shell flex flex-col gap-4 px-4 pt-4 pb-12">
            <GlassBar className="flex-wrap justify-between gap-2 rounded-panel p-2 md:flex-nowrap md:rounded-round md:p-1.5 md:pl-5">
                <strong className="whitespace-nowrap pl-2 tracking-tight md:pl-0">
                    Speedtest<span className="hidden lg:inline"> Monitor</span>
                </strong>
                <div className="flex items-center gap-2 md:order-3">
                    <ThemeSwitch />
                    {user ? <AccountMenu user={user} component={page.component} /> : null}
                </div>
                <SegmentedControl label="Pages" items={navItems} className="w-full md:order-2 md:w-auto" />
            </GlassBar>
            <main className="flex flex-col gap-4">{children}</main>
        </div>
    );
}
