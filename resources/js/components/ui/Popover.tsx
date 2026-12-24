import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { type ReactNode, type RefObject, useEffect, useRef } from 'react';
import { MOTION_DURATIONS, MOTION_EASE } from '../../lib/motion';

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

    const classes = [
        'absolute top-full right-0 z-30 mt-2 origin-top-right rounded-panel border border-rim bg-glass-popover p-3 shadow-bar',
        className ?? '',
    ]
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
                    initial={reduceMotion ? false : { opacity: 0, y: -4, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={
                        reduceMotion ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4, scale: 0.97 }
                    }
                    transition={
                        reduceMotion
                            ? { duration: 0 }
                            : { duration: MOTION_DURATIONS.popover, ease: MOTION_EASE.popover }
                    }
                >
                    {children}
                </m.div>
            ) : null}
        </AnimatePresence>
    );
}
