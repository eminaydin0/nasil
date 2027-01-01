import type { CSSProperties } from 'react';

/** Masaya düşen kartın sırası, eğimi ve kayması */
export const drop = (order: number, tilt: number, x = 0, y = 0) => ({ '--i': order, '--tilt': `${tilt}deg`, '--x': `${x}%`, '--y': `${y}%` }) as CSSProperties;
