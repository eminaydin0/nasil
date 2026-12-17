import { readStored, writeStored } from './storage';

/** Son oynayanlar: bir araçta yazılan isim diğerlerinde hazır çıkar. */
const KEY = 'kuraline_oyuncular_v1';
const LIMIT = 24;
const PLACEHOLDER = /^(oyuncu|takım|bilgisayar)\s*[\dA-D]*$|^\d+\. takım$/i;

export function loadRoster() {
  const list = readStored(KEY, []);
  return Array.isArray(list) ? list.filter((name) => typeof name === 'string' && name.trim()) : [];
}

export function rememberNames(names) {
  const fresh = names.map((name) => String(name || '').trim()).filter((name) => name && name.length <= 24 && !PLACEHOLDER.test(name));
  if (!fresh.length) return;
  writeStored(KEY, [...new Set([...fresh, ...loadRoster()])].slice(0, LIMIT));
}

/** Araçtan araca isim taşıma: ör. takımlar → skor tablosu. Bir kez okunur. */
const HANDOFF = 'kuraline_isim_aktar';

export function handOffNames(names) {
  try {
    window.sessionStorage.setItem(HANDOFF, JSON.stringify(names));
  } catch {
    /* isimler elle yazılır */
  }
}

export function peekHandOff() {
  try {
    const names = JSON.parse(window.sessionStorage.getItem(HANDOFF) || 'null');
    return Array.isArray(names) && names.length ? names.map(String) : null;
  } catch {
    return null;
  }
}

export function clearHandOff() {
  try {
    window.sessionStorage.removeItem(HANDOFF);
  } catch {
    /* yoksay */
  }
}
