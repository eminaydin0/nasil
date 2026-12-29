/** Site araması: Türkçe harfe ve büyük-küçüğe duyarsız, birkaç kelimeyle, tek harf hatasını bağışlayan eşleşme. */
const FOLD = { ç: 'c', ğ: 'g', ı: 'i', i̇: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };

export function fold(value) {
  return String(value || '')
    .toLocaleLowerCase('tr')
    .normalize('NFC')
    .replace(/[çğıöşüâîû]/g, (c) => FOLD[c] || c)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** İki kelime arasında en çok bir harf fark (ekleme, silme, değişme) var mı? */
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let miss = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    miss += 1;
    if (miss > 1) return false;
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  return miss + (a.length - i) + (b.length - j) <= 1;
}

function tokenScore(token, title, words, extra) {
  if (title.startsWith(token)) return 100;
  if (words.some((word) => word.startsWith(token))) return 80;
  if (title.includes(token)) return 60;
  if (token.length >= 4 && words.some((word) => near(word.slice(0, token.length), token) || near(word, token))) return 40;
  if (extra.includes(token)) return 20;
  return 0;
}

/**
 * @param items [{ title, extra? }]: extra aramada sayılan ama gösterilmeyen metin (kategori, açıklama)
 * @returns eşleşenler, en iyiden başlayarak. Her kelime bir yerde tutmalıdır.
 */
export function searchItems(items, query, limit = 8) {
  const tokens = fold(query).split(' ').filter(Boolean);
  if (!tokens.length) return [];
  const scored = [];
  for (const item of items) {
    const title = item.folded ?? (item.folded = fold(item.title));
    const extra = item.foldedExtra ?? (item.foldedExtra = fold(item.extra));
    const words = title.split(' ');
    let total = 0;
    let ok = true;
    for (const token of tokens) {
      const score = tokenScore(token, title, words, extra);
      if (!score) {
        ok = false;
        break;
      }
      total += score;
    }
    if (ok) scored.push({ item, score: total - title.length * 0.1 + (item.boost || 0) });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((entry) => entry.item);
}
