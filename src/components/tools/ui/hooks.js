import { useEffect, useState } from 'react';
import { readStored, writeStored } from './storage';

/** localStorage'da yaşayan durum. sanitize bozuk ya da eski kaydı düzeltir. */
export function useStored(key, sanitize) {
  const [value, setValue] = useState(() => sanitize(readStored(key, null)));
  useEffect(() => {
    writeStored(key, value);
  }, [key, value]);
  return [value, setValue];
}

/** Oyun sürerken telefon ekranı kararmasın. Desteklenmiyorsa sessizce geçer. */
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return undefined;
    let lock = null;
    let cancelled = false;
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (cancelled) next.release();
        else lock = next;
      } catch {
        /* pil tasarrufu açık olabilir */
      }
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', request);
      lock?.release().catch(() => {});
    };
  }, [active]);
}
