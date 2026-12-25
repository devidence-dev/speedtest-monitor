import { Form, usePage } from '@inertiajs/react';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { PublisherLogo } from '../components/PublisherLogo';
import { Button } from '../components/ui/Button';
import { GlassBar } from '../components/ui/GlassBar';
import { Popover } from '../components/ui/Popover';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { ThemeSwitch } from '../components/ui/ThemeSwitch';
import { generateLights, lightsBackground } from '../lib/lights';
import { sectionFromPath } from '../lib/navigation';
import type { AuthUser, SharedAuthProps } from '../types/auth';

export interface AppLayoutProps {
    children: ReactNode;
}

function DashboardIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M2.2 11.5a5.9 5.9 0 1 1 11.6 0M8 10.2l2.6-3.4" />
        </svg>
    );
}

function HistoryIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <circle cx="8" cy="8" r="5.8" />
            <path d="M8 4.8V8l2.2 1.5" />
        </svg>
    );
}

function SettingsIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M2.5 5h6M12 5h1.5M2.5 11H4M7.5 11h6" />
            <circle cx="10.2" cy="5" r="1.7" />
            <circle cx="5.8" cy="11" r="1.7" />
        </svg>
    );
}

function ShieldIcon() {
    return (
        <svg
            width="13"
            height="13"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
            strokeLinecap="round"
            aria-hidden="true"
        >
            <path d="M8 1.8l5 1.9v3.8c0 3.1-2.1 5.5-5 6.7-2.9-1.2-5-3.6-5-6.7V3.7zM5.9 7.9l1.5 1.5 2.8-2.9" />
        </svg>
    );
}

function SignOutIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M6.2 2.5H4A1.5 1.5 0 0 0 2.5 4v8A1.5 1.5 0 0 0 4 13.5h2.2M10.3 11l3-3-3-3M13 8H6.3" />
        </svg>
    );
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
                className="btn-glass btn-plain grid h-control w-control place-items-center p-0 text-label font-semibold text-ink"
            >
                {initial}
            </button>
            <Popover open={open} onClose={close} triggerRef={triggerRef} label="Account" className="account-popover">
                <div className="flex items-center gap-3 px-1 pt-1 pb-3.5">
                    <span className="account-avatar" aria-hidden="true">
                        {initial}
                    </span>
                    <div className="min-w-0 flex-1">
                        <strong className="block truncate text-label font-semibold text-ink" title={user.username}>
                            {user.username}
                        </strong>
                        {user.role === 'admin' ? (
                            <span className="mt-0.5 inline-flex items-center gap-1.5 text-caption font-semibold text-accent">
                                <ShieldIcon />
                                Admin
                            </span>
                        ) : null}
                    </div>
                </div>
                <div className="border-t border-hairline pt-3">
                    <Form action="/logout" method="post">
                        <Button type="submit" tone="contrast" className="w-full">
                            <SignOutIcon />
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
    const [lights] = useState(() => lightsBackground(generateLights()));

    const navItems = [
        { href: '/', label: 'Dashboard', current: current === 'dashboard', icon: <DashboardIcon /> },
        { href: '/results', label: 'History', current: current === 'history', icon: <HistoryIcon /> },
        ...(isAdmin
            ? [{ href: '/settings', label: 'Settings', current: current === 'settings', icon: <SettingsIcon /> }]
            : []),
    ];

    return (
        <>
            <div className="lights-layer" aria-hidden="true" style={{ backgroundImage: lights }} />
            <div className="page-shell flex flex-col gap-5 px-3 pt-3 pb-8 md:px-5 md:pt-5 md:pb-12">
                <GlassBar className="flex-wrap justify-between gap-2 rounded-panel p-2 md:flex-nowrap md:rounded-round md:px-4 md:py-1.5">
                    {/* The brand and the tools share the free room equally, so the navigation stands in the middle. */}
                    <strong className="flex items-center gap-1 whitespace-nowrap text-label tracking-tight sm:gap-2 sm:text-body md:flex-1">
                        <img src="/favicon.svg" alt="" className="size-6 sm:size-8" />
                        <span>
                            Speedtest<span className="brand-tight:sr-only"> Monitor</span>
                        </span>
                    </strong>
                    <div className="flex items-center gap-2 md:order-3 md:min-w-max md:flex-1 md:justify-end">
                        <ThemeSwitch />
                        {user ? <AccountMenu user={user} component={page.component} /> : null}
                    </div>
                    <SegmentedControl bare label="Pages" items={navItems} className="w-full md:order-2 md:w-auto" />
                </GlassBar>
                <main className="flex flex-col gap-5">{children}</main>
                <footer>
                    <PublisherLogo />
                </footer>
            </div>
        </>
    );
}
