export const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
export const minus = (n) => (n < 0 ? `−${-n}` : String(n));
