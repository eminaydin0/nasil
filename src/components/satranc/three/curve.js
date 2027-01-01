/** Noktalardan geçen kapalı, yumuşak eğri (centripetal Catmull-Rom). */
export function smoothLoop(points, samples) {
  const n = points.length;
  const at = (i) => points[(i + n) % n];
  const gap = (a, b) => Math.max(1e-4, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5);
  return Array.from({ length: samples }, (_, s) => {
    const u = (s / samples) * n;
    const i = Math.floor(u);
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const t1 = gap(p0, p1);
    const t2 = t1 + gap(p1, p2);
    const t3 = t2 + gap(p2, p3);
    const t = t1 + (u - i) * (t2 - t1);
    const mix = (a, b, ta, tb) => a.map((v, k) => (v * (tb - t) + b[k] * (t - ta)) / (tb - ta));
    const a1 = mix(p0, p1, 0, t1);
    const a2 = mix(p1, p2, t1, t2);
    const a3 = mix(p2, p3, t2, t3);
    return mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2);
  });
}
