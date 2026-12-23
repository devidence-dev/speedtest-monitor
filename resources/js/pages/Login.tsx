import { Head } from '@inertiajs/react';
import { GlassPanel } from '../components/ui/GlassPanel';

export interface LoginProps {
    configured: boolean;
    status?: string | null;
}

export default function Login({ configured, status }: Readonly<LoginProps>) {
    const message = status || (configured ? null : 'Login is not configured.');

    return (
        <div className="flex min-h-screen items-center justify-center px-4 py-12 text-ink">
            <Head title="Sign in — Speedtest Monitor" />
            <main className="w-full max-w-md">
                <GlassPanel className="flex flex-col gap-5 p-6 text-center md:p-8">
                    <div className="flex flex-col gap-2">
                        <h1 className="text-heading font-semibold tracking-tight">Speedtest Monitor</h1>
                        <p className="text-label text-ink-soft">
                            Sign in with your Authelia account to view connection history.
                        </p>
                    </div>

                    {message ? (
                        <p
                            role="alert"
                            className="rounded-control border border-rim bg-glass-danger px-4 py-3 text-label text-danger"
                        >
                            {message}
                        </p>
                    ) : null}

                    {configured ? (
                        <a
                            href="/auth/authelia/redirect"
                            className="glass-control inline-grid min-h-11 w-full place-items-center rounded-round px-4.5 text-label font-semibold hover:bg-glass-control-hover"
                        >
                            Sign in with Authelia
                        </a>
                    ) : null}
                </GlassPanel>
            </main>
        </div>
    );
}
