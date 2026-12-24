import { useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import type { ReactNode } from 'react';
import { MOTION_DURATIONS, MOTION_EASE, MOTION_STAGGER } from '../../lib/motion';

export interface EnterSectionProps {
    /** Position on the page: sections enter one after another. */
    index: number;
    children: ReactNode;
}

/** Fades and raises a section into place once, when it mounts. */
export function EnterSection({ index, children }: Readonly<EnterSectionProps>) {
    const reduceMotion = useReducedMotion() ?? false;
    return (
        <m.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: MOTION_DURATIONS.enter, delay: index * MOTION_STAGGER, ease: MOTION_EASE.enter }}
        >
            {children}
        </m.div>
    );
}
