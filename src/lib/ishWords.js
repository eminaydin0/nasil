/**
 * İsim Şehir kelime doğrulama — oyun tarafı. Kurallar Edge Function ile ortak dosyadadır.
 * Saf mantık: Node testleri doğrudan import eder. Ağ çağrısı isim-sehir-hayvan/useWordChecks.js içinde.
 */
import { STATUS, categoryKey, cleanAnswer, foldWord, letterMatches, matchKey, normalizeWord, startingLetter, strictLetter } from '../../supabase/functions/_shared/wordRules.js';

export { STATUS, categoryKey, cleanAnswer, foldWord, letterMatches, matchKey, normalizeWord, startingLetter, strictLetter };

/** Sunucunun aynı saydığı cevaplar için anahtar (validate-words sonuçlarını eşlemek için). */
export const serverKey = (category, answer) => {
  const key = categoryKey(category);
  return `${key}|${matchKey(key, cleanAnswer(answer))}`;
};

/** Masadaki karar anahtarı: kategori sırası + katlanmış cevap. "Emin" ve "emın" aynı anahtarı alır. */
export const checkKey = (c, answer) => `${c}|${foldWord(answer)}`;

const FINAL = new Set([STATUS.valid, STATUS.invalid, STATUS.review]);
export const isFinal = (check) => Boolean(check && FINAL.has(check.s));

/** Sunucu sonucunu masaya yayınlanacak küçük kayda çevirir. */
export function toCheck(res) {
  const check = { s: res.status, r: String(res.reason || '').slice(0, 80) };
  if (res.source) check.src = res.source;
  if (res.canonical && foldWord(res.canonical) !== foldWord(res.answer)) check.c = String(res.canonical).slice(0, 60);
  return check;
}

/** Yayından ya da kayıttan gelen kararları temizler. */
export function sanitizeChecks(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, value] of Object.entries(raw).slice(0, 300)) {
    if (typeof key !== 'string' || key.length > 80 || !value || !Object.values(STATUS).includes(value.s)) continue;
    out[key] = { s: value.s, r: String(value.r || '').slice(0, 80) };
    if (typeof value.src === 'string') out[key].src = value.src.slice(0, 12);
    if (typeof value.c === 'string' && value.c) out[key].c = value.c.slice(0, 60);
  }
  return out;
}
