import type { CSSProperties } from 'react';

export interface DotProps {
    color?: string;
    variant?: 'solid' | 'halo' | 'off';
    live?: boolean;
}

export function Dot({ color, variant = 'solid', live = false }: Readonly<DotProps>) {
    const classes = [
        'dot',
        variant === 'halo' ? 'dot-halo' : '',
        variant === 'off' ? 'dot-off' : '',
        live ? 'dot-live' : '',
    ]
        .filter(Boolean)
        .join(' ');
    const style = color ? ({ '--dot-color': color } as CSSProperties) : undefined;
    return <span aria-hidden="true" className={classes} style={style} />;
}
