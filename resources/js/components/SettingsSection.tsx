import type { ReactNode } from 'react';
import { GlassPanel } from './ui/GlassPanel';

export interface SettingsSectionProps {
    /** The id of the heading. */
    id: string;
    title: string;
    description: string;
    className?: string;
    children: ReactNode;
}

export function SettingsSection({ id, title, description, className, children }: Readonly<SettingsSectionProps>) {
    const classes = ['settings-section', className ?? ''].filter(Boolean).join(' ');
    return (
        <section className={classes} aria-labelledby={id}>
            <header className="flex flex-col gap-1.5 md:pt-4">
                <h2 id={id} className="text-heading font-bold tracking-tight text-ink">
                    {title}
                </h2>
                <p className="text-label text-ink-ground">{description}</p>
            </header>
            <GlassPanel className="p-4 md:p-6">{children}</GlassPanel>
        </section>
    );
}
