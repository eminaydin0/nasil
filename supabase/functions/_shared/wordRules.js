/**
 * İsim Şehir kelime kuralları: Türkçe normalizasyon, kategori anahtarı, harf ve anlamsızlık kontrolü.
 * Bağımlılığı yok; tarayıcı (src/lib/ishWords.js), Edge Function'lar ve Node testleri aynı dosyayı kullanır.
 */

const TR = 'tr-TR';

// Noktalama, boşluk, simge: harf ve rakam dışındaki her şey
const NON_WORD = /[^\p{L}\p{N}]+/gu;
const COMBINING = /\p{M}+/gu;

// NFD ile ayrışmayan yabancı harfler (Wrocław, Đà Nẵng, Ørsted, Straße) Latin karşılığına iner
const FOREIGN_MAP = { ł: 'l', đ: 'd', ð: 'd', ø: 'o', æ: 'ae', œ: 'oe', ß: 'ss', þ: 'th' };
const FOREIGN_RE = /[łđðøæœßþ]/g;

const FOLD_MAP = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
const FOLD_RE = /[çğıöşüâîû]/g;

/** Ekranda gösterilecek temiz yazı: baş/son boşluk ve noktalama gider, iç boşluklar teke iner. Büyük/küçük harf korunur. */
export function cleanAnswer(text) {
  return String(text ?? '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .slice(0, 40);
}

/**
 * Türkçe karakterleri koruyan arama biçimi: "  İstanbul'a. " → "istanbula", "KEDİ" → "kedi", "EMIN" → "emın".
 * Sözlükte normalized_word olarak saklanır; aynı kategoride tekrar eklemeyi bu engeller.
 */
export function normalizeWord(text) {
  const nfc = String(text ?? '').normalize('NFC').toLocaleLowerCase(TR);
  // Ayrık yazılmış noktalar ve şapkalar (i + U+0307, a + U+0302) temizlenir, Türkçe harfler korunur
  return nfc
    .normalize('NFD')
    .replace(/([cgosu])\u0327/g, (_, ch) => ({ c: 'ç', s: 'ş' })[ch] || ch)
    .replace(/([gu])\u0306/g, (_, ch) => (ch === 'g' ? 'ğ' : ch))
    .replace(/([ou])\u0308/g, (_, ch) => (ch === 'o' ? 'ö' : 'ü'))
    .replace(COMBINING, '')
    .normalize('NFC')
    .replace(FOREIGN_RE, (ch) => FOREIGN_MAP[ch])
    .replace(NON_WORD, '');
}

/**
 * Karşılaştırma anahtarı: Türkçe harfler Latin karşılığına iner.
 * "Emin" = "emın" = "EMİN" = "EMIN" → "emin"; "Köpek" = "KOPEK" → "kopek".
 * Oyuncu cevapları ve sözlük araması bu anahtarla eşleşir; I/İ, C/Ç gibi harf farkını sözlükteki starting_letter çözer.
 */
export function foldWord(text) {
  return normalizeWord(text).replace(FOLD_RE, (ch) => FOLD_MAP[ch]);
}

// "Ağrı Dağı" = "Ağrı", "Fırat Nehri" = "Fırat": coğrafi adlarda tür eki eşleşmeyi bozmasın
const CATEGORY_SUFFIXES = {
  'nehir-dag': ['daglari', 'dagi', 'golu', 'nehri', 'irmagi', 'cayi', 'denizi', 'baraji', 'selalesi'],
};

/** Sözlük eşleştirme anahtarı (folded_word): foldWord + kategoriye özel ek temizliği. */
export function matchKey(category, text) {
  const folded = foldWord(text);
  for (const suffix of CATEGORY_SUFFIXES[category] || []) {
    if (folded.endsWith(suffix) && folded.length - suffix.length >= 2) return folded.slice(0, -suffix.length);
  }
  return folded;
}

/** Kelimenin Türkçe ilk harfi, büyük: "istanbul" → "İ", "ırmak" → "I", "çeşme" → "Ç". */
export function startingLetter(word) {
  const first = normalizeWord(word).charAt(0);
  return first ? first.toLocaleUpperCase(TR) : '';
}

/** Harf kontrolü (hoşgörülü): Türkçe klavyesi olmayan "IZMIR" İ turunda, "Cesme" Ç turunda geçer. Kesin karar sözlükte. */
export function letterMatches(answer, letter) {
  const a = foldWord(answer);
  const l = foldWord(letter);
  return Boolean(a && l) && a.startsWith(l);
}

/** Harf kontrolü (kesin): kelimenin doğru yazılışı bu harfle mi başlıyor. */
export function strictLetter(word, letter) {
  const l = String(letter ?? '').normalize('NFC').toLocaleUpperCase(TR);
  return Boolean(l) && startingLetter(word) === l;
}

/** Oyundaki başlık adı → sözlük kategorisi. Bilinmeyen başlıklar kendi anahtarını alır (sözlük boş, AI ya da hakem karar verir). */
export const CATEGORY_LABELS = {
  isim: 'İsim',
  sehir: 'Şehir',
  hayvan: 'Hayvan',
  bitki: 'Bitki',
  esya: 'Eşya',
  ulke: 'Ülke',
  meslek: 'Meslek',
  unlu: 'Ünlü',
  yemek: 'Yemek',
  renk: 'Renk',
  marka: 'Marka',
  film: 'Film',
  spor: 'Spor',
  'nehir-dag': 'Nehir / Dağ',
};

const CATEGORY_ALIASES = {
  ad: 'isim',
  isimler: 'isim',
  kiz: 'isim',
  erkek: 'isim',
  sehirler: 'sehir',
  il: 'sehir',
  ilce: 'sehir',
  hayvanlar: 'hayvan',
  bitkiler: 'bitki',
  cicek: 'bitki',
  esyalar: 'esya',
  nesne: 'esya',
  ulkeler: 'ulke',
  meslekler: 'meslek',
  unluler: 'unlu',
  yemekler: 'yemek',
  renkler: 'renk',
  markalar: 'marka',
  filmler: 'film',
  sporlar: 'spor',
  nehirdag: 'nehir-dag',
  dagnehir: 'nehir-dag',
};

export function categoryKey(name) {
  const folded = foldWord(name);
  if (!folded) return '';
  if (CATEGORY_LABELS[folded]) return folded;
  if (CATEGORY_ALIASES[folded]) return CATEGORY_ALIASES[folded];
  const slug = String(name ?? '')
    .normalize('NFC')
    .toLocaleLowerCase(TR)
    .split(/[^\p{L}\p{N}]+/u)
    .map(foldWord)
    .filter(Boolean)
    .join('-');
  return slug === 'nehir-dag' || slug === 'dag-nehir' ? 'nehir-dag' : slug.slice(0, 30);
}

export function categoryLabel(key) {
  return CATEGORY_LABELS[key] || key;
}

const VOWELS = new Set('aeıioöuüâîû');
// Yabancı adlarda y sesli harf işi görür (Kyzyl, Bryansk, Springs)
const VOWELS_Y = new Set([...VOWELS, 'y']);
const KEYBOARD_ROWS = ['qwertyuıopğü', 'asdfghjklşi', 'zxcvbnmöç'];

/**
 * Açıkça anlamsız yazıları AI'a göndermeden eler. Bilerek temkinli: şüpheli ama olası kelimeler AI'a gider.
 * @returns {string|null} sebep ya da null
 */
export function gibberishReason(answer) {
  const word = normalizeWord(answer);
  if (!word) return 'Boş';
  const letters = word.replace(/\d/g, '');
  if (letters.length < 2) return 'Tek harf geçerli değil';
  if (!/^[a-zçğıöşüqwx]+$/.test(letters)) return 'Türkçe harf dışı karakter';
  if (![...letters].some((ch) => VOWELS_Y.has(ch))) return 'Hiç sesli harf yok';
  // 5 tuş: "asdfg", "qwert" yakalanır; "Liberty" (erty), "Wertheim" (wert) gerçek kelimedir
  for (const row of KEYBOARD_ROWS) {
    for (let i = 0; i + 5 <= row.length; i += 1) {
      if (letters.includes(row.slice(i, i + 5))) return 'Klavyede rastgele basılmış';
    }
  }
  // Kelime kelime ölçülür: "Johnny Depp", "Nietzsche", "Barrett Town" gerçek adlardır
  for (const token of String(answer ?? '').split(/[^\p{L}]+/u).map(normalizeWord).filter(Boolean)) {
    if (/(.)\1\1/.test(token)) return 'Aynı harf üst üste';
    let run = 0;
    let longest = 0;
    for (const ch of token) {
      run = VOWELS_Y.has(ch) ? 0 : run + 1;
      longest = Math.max(longest, run);
    }
    // "Epldlljs" (7), "kdkfjdkf" (8); Türkçe ve Avrupa dillerinde 6 ünsüz yan yana gelmez
    if (longest >= 6) return 'Okunamayan harf dizisi';
  }
  return null;
}

/** İki yazı arasındaki düzenleme uzaklığı (AI'ın önerdiği doğru yazılış cevaba yakın mı). */
export function editDistance(a, b) {
  const s = [...a];
  const t = [...b];
  let prev = Array.from({ length: t.length + 1 }, (_, i) => i);
  for (let i = 1; i <= s.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= t.length; j += 1) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[t.length];
}

/** Doğrulama sonucu durumları */
export const STATUS = {
  valid: 'valid', // puan alır
  invalid: 'invalid', // puan almaz
  review: 'review', // emin değiliz: hakem (masayı kuran) karar verir, varsayılan 0
  checking: 'checking', // AI hâlâ çalışıyor, birazdan tekrar sorulur
};
