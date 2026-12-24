import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import { AppLayout } from './layouts/AppLayout';

const LAYOUTLESS_PAGES = new Set(['Login', 'Error']);

void createInertiaApp({
    serverHead: true,
    progress: {
        color: 'var(--accent)',
    },
    layout: (name) => (LAYOUTLESS_PAGES.has(name) ? undefined : AppLayout),
    withApp: (app) => (
        <MotionConfig reducedMotion="user">
            <LazyMotion features={domAnimation} strict>
                {app}
            </LazyMotion>
        </MotionConfig>
    ),
});
