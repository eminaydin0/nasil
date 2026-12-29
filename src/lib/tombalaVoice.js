/** Tombalanın sesli anonsları: hangi kayıt, hangi metin, hangi adres. Saf fonksiyonlar; sunucu da kullanır. */

const ONES = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
const PRIZES = { p1: 'Birinci çinko!', p2: 'İkinci çinko!', p3: 'Tombala!' };

// Ses ya da okuyuş değişirse artır: adres değişir, önbellekteki eski kayıtlar kullanılmaz.
const VERSION = 1;

/** 1-99 arası sayının Türkçe okunuşu: 17 → "on yedi". */
export function numberWords(n) {
  const value = Number(n);
  if (!Number.isInteger(value) || value < 1 || value > 99) return '';
  return [TENS[Math.floor(value / 10)], ONES[value % 10]].filter(Boolean).join(' ');
}

/** Kayıt anahtarı: sayı için "n17", ödül için "p1" | "p2" | "p3". */
export const numberClip = (n) => `n${n}`;
export const prizeClip = (k) => `p${k}`;

/** Anahtarın okunacak metni; geçersiz anahtarda null. Sayı yazıyla verilir ki ses onu Türkçe okusun. */
export function clipText(key) {
  if (PRIZES[key]) return PRIZES[key];
  const match = /^n([1-9]\d?)$/.exec(String(key || ''));
  if (!match || Number(match[1]) > 90) return null;
  const words = numberWords(match[1]);
  return `${words[0].toLocaleUpperCase('tr-TR')}${words.slice(1)}.`;
}

export const clipUrl = (key) => `/api/ai/speak?t=${key}&v=${VERSION}`;

/** Bütün kayıtların anahtarları (önbelleği ısıtmak için). */
export const allClips = () => [...Array.from({ length: 90 }, (_, i) => numberClip(i + 1)), 'p1', 'p2', 'p3'];
