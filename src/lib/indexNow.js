/**
 * Yayınlanan haber/oyunu arama motorlarına bildirir (/api/indexnow).
 * Arka planda çalışır: hata olursa admin'in kaydetme işlemi etkilenmez.
 */
export function notifyIndexNow(type, slug) {
  if (import.meta.env.DEV || !slug) return;
  fetch('/api/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, slug }),
    keepalive: true,
  }).catch((err) => console.warn('IndexNow bildirimi gönderilemedi:', err));
}
