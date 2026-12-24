import { useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { interpolateCount, MOTION_DURATIONS } from '../../lib/motion';

export interface AnimatedNumberProps {
    value: number | null;
    format: (value: number) => string;
    empty?: string;
    className?: string;
}

export function AnimatedNumber({ value, format, empty = '—', className }: Readonly<AnimatedNumberProps>) {
    const reduceMotion = useReducedMotion() ?? false;
    const [display, setDisplay] = useState<number | null>(value);
    const previousRef = useRef<number | null>(value);

    useEffect(() => {
        const from = previousRef.current;
        previousRef.current = value;

        if (value === null || from === null || from === value || reduceMotion) {
            setDisplay(value);
            return;
        }

        const durationMs = MOTION_DURATIONS.count * 1000;
        const start = performance.now();
        let frameId = 0;

        const tick = (now: number) => {
            const progress = Math.min(1, (now - start) / durationMs);
            setDisplay(interpolateCount(from, value, progress));
            if (progress < 1) {
                frameId = requestAnimationFrame(tick);
            }
        };

        frameId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frameId);
    }, [value, reduceMotion]);

    const text = display === null ? empty : format(display);
    return <span className={className}>{text}</span>;
}
