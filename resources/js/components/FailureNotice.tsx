import { GlassPanel } from './ui/GlassPanel';

export interface FailureNoticeProps {
    date: string;
    message: string | null;
}

export function FailureNotice({ date, message }: Readonly<FailureNoticeProps>) {
    return (
        <GlassPanel tone="danger" className="flex items-center gap-3 px-5 py-3">
            <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className="shrink-0 text-danger"
                aria-hidden="true"
            >
                <path d="M12 8v5M12 16.5v.01" />
                <circle cx="12" cy="12" r="9" />
            </svg>
            <p className="text-label">
                <strong className="font-semibold text-ink">The last test failed</strong>{' '}
                <span className="text-ink-soft">
                    {date}
                    {message ? `. ${message}` : ''}
                </span>
            </p>
        </GlassPanel>
    );
}
