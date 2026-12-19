/** Analitik bölümlerinde ortak biçimlendiriciler. */

export const fmt = (n) => Number(n || 0).toLocaleString('tr-TR');

export function formatDuration(sec) {
  const s = Math.round(Number(sec) || 0);
  if (s < 60) return `${s}sn`;
  const m = Math.floor(s / 60);
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rm = m % 60;
    return rm ? `${h}sa ${rm}dk` : `${h}sa`;
  }
  const r = s % 60;
  return r ? `${m}dk ${r}sn` : `${m}dk`;
}

/** Düşük kontrastlı, birbirinden ayrılan grafik renkleri (turuncu tek vurgu). */
export const CHART_COLORS = ['#f97316', '#57534e', '#a8a29e', '#d6d3d1', '#fdba74'];
