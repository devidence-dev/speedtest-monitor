interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function ErrorPage({ error }: Readonly<Props>) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-ground px-6 text-ink">
            <main className="glass glass-panel flex items-center gap-4 px-6 py-5 text-ink-soft">
                <span className="border-r border-hairline pr-4 text-heading font-semibold text-ink">
                    {error.status}
                </span>
                <p className="text-label">{error.message}</p>
            </main>
        </div>
    );
}
