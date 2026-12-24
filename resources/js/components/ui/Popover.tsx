import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { type ReactNode, type RefObject, useEffect, useRef } from 'react';
import { MOTION_DURATIONS, MOTION_EASE, presenceMotion } from '../../lib/motion';

export interface PopoverProps {
    open: boolean;
    onClose: () => void;
    triggerRef: RefObject<HTMLElement | null>;
    label: string;
    className?: string;
    children: ReactNode;
}

export function Popover({ open, onClose, triggerRef, label, className, children }: Readonly<PopoverProps>) {
    const panelRef = useRef<HTMLDivElement | null>(null);
    const reduceMotion = useReducedMotion() ?? false;

    useEffect(() => {
        if (!open) {
            return;
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
                triggerRef.current?.focus();
            }
        };

        const handlePointerDown = (event: MouseEvent | TouchEvent) => {
            const target = event.target as Node | null;
            if (!target) {
                return;
            }
            if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) {
                return;
            }
            onClose();
        };

        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('touchstart', handlePointerDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('touchstart', handlePointerDown);
        };
    }, [open, onClose, triggerRef]);

    const classes = ['glass-popover absolute top-full right-0 mt-2 origin-top-right rounded-panel p-3', className ?? '']
        .filter(Boolean)
        .join(' ');

    return (
        <AnimatePresence>
            {open ? (
                <m.div
                    ref={panelRef}
                    role="dialog"
                    aria-label={label}
                    className={classes}
                    {...presenceMotion(reduceMotion, {
                        enter: { y: -4, scale: 0.97 },
                        leave: { y: -4, scale: 0.97 },
                        duration: MOTION_DURATIONS.popover,
                        ease: MOTION_EASE.popover,
                    })}
                >
                    {children}
                </m.div>
            ) : null}
        </AnimatePresence>
    );
}
