const COLORS = 6;

/** Oyuncu/takım rengi: okey taşının renkleri sırayla. */
export const tint = (index) => ({ '--c': `var(--tk-c${index % COLORS})` });
