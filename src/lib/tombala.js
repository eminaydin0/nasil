/**
 * Tombala — saf mantık (React'siz; Node testleri doğrudan import eder).
 *
 * Kart düzeni (Türk tombalası, 1–90):
 * - 3 satır × 9 sütun, toplam 15 sayı, her satırda tam 5 sayı.
 * - Sütun aralıkları: 1–9, 10–19, 20–29, …, 70–79, 80–90.
 * - Her sütunda 1–3 sayı olur, sütun içinde yukarıdan aşağı küçükten büyüğe dizilir.
 */

export const TOMBALA_MAX = 90;
export const ROWS = 3;
export const COLS = 9;
export const NUMBERS_PER_ROW = 5;
export const NUMBERS_PER_CARD = ROWS * NUMBERS_PER_ROW;
export const MAX_PRINT_CARDS = 60;

/** Sütun c'nin sayı aralığı: [min, max] */
export function columnRange(col) {
  if (col === 0) return [1, 9];
  if (col === COLS - 1) return [80, 90];
  return [col * 10, col * 10 + 9];
}

function randomInt(max, rng) {
  return Math.floor(rng() * max);
}

function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1, rng);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickDistinct(min, max, count, rng) {
  const pool = [];
  for (let n = min; n <= max; n += 1) pool.push(n);
  return shuffle(pool, rng).slice(0, count).sort((a, b) => a - b);
}

/** Bir sütun dağılımını satırlara yerleştirmeyi dener; olmazsa null döner. */
function placeColumns(counts, rng) {
  const capacity = Array(ROWS).fill(NUMBERS_PER_ROW);
  const placement = Array(COLS).fill(null);

  // Önce 3'lü, sonra 2'li, en son 1'li sütunlar; eşitlikte rastgele.
  const order = shuffle(
    counts.map((count, col) => ({ col, count })),
    rng
  ).sort((a, b) => b.count - a.count);

  for (const { col, count } of order) {
    const rows = shuffle([0, 1, 2], rng)
      .filter((row) => capacity[row] > 0)
      .sort((a, b) => capacity[b] - capacity[a])
      .slice(0, count);
    if (rows.length < count) return null;
    rows.forEach((row) => {
      capacity[row] -= 1;
    });
    placement[col] = rows.sort((a, b) => a - b);
  }

  return capacity.every((left) => left === 0) ? placement : null;
}

/**
 * Geçerli bir tombala kartı üretir.
 * @returns {{ rows: (number|null)[][] }} 3 satır, her satır 9 hücre (boş hücre null)
 */
export function generateCard(rng = Math.random) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const counts = Array(COLS).fill(1);
    let extra = NUMBERS_PER_CARD - COLS;
    while (extra > 0) {
      const col = randomInt(COLS, rng);
      if (counts[col] < ROWS) {
        counts[col] += 1;
        extra -= 1;
      }
    }

    const placement = placeColumns(counts, rng);
    if (!placement) continue;

    const rows = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    placement.forEach((rowList, col) => {
      const [min, max] = columnRange(col);
      const numbers = pickDistinct(min, max, rowList.length, rng);
      rowList.forEach((row, i) => {
        rows[row][col] = numbers[i];
      });
    });
    return { rows };
  }
  throw new Error('Tombala kartı üretilemedi');
}

export function cardNumbers(card) {
  return card.rows.flat().filter((n) => n !== null);
}

function cardSignature(card) {
  return cardNumbers(card).join(',');
}

/** Birbirinin aynısı olmayan `count` kart üretir (en fazla MAX_PRINT_CARDS). */
export function generateCards(count, rng = Math.random) {
  const total = Math.max(1, Math.min(MAX_PRINT_CARDS, Math.floor(Number(count) || 1)));
  const seen = new Set();
  const cards = [];
  while (cards.length < total) {
    const card = generateCard(rng);
    const signature = cardSignature(card);
    if (seen.has(signature)) continue;
    seen.add(signature);
    cards.push(card);
  }
  return cards;
}

/** Kartın geçerli olup olmadığını denetler (test ve localStorage'dan okuma için). */
export function isValidCard(card) {
  if (!card || !Array.isArray(card.rows) || card.rows.length !== ROWS) return false;
  const seen = new Set();
  for (const row of card.rows) {
    if (!Array.isArray(row) || row.length !== COLS) return false;
    if (row.filter((n) => n !== null).length !== NUMBERS_PER_ROW) return false;
  }
  for (let col = 0; col < COLS; col += 1) {
    const [min, max] = columnRange(col);
    const values = card.rows.map((row) => row[col]).filter((n) => n !== null);
    if (values.length < 1) return false;
    for (let i = 0; i < values.length; i += 1) {
      const n = values[i];
      if (!Number.isInteger(n) || n < min || n > max || seen.has(n)) return false;
      if (i > 0 && values[i - 1] >= n) return false;
      seen.add(n);
    }
  }
  return seen.size === NUMBERS_PER_CARD;
}

/** Kaç satır tamamen işaretli: 0, 1 (1. çinko), 2 (2. çinko), 3 (tombala). */
export function completedRows(card, marked) {
  const set = marked instanceof Set ? marked : new Set(marked);
  return card.rows.filter((row) => row.every((n) => n === null || set.has(n))).length;
}

export function cardStatusLabel(rowsDone) {
  if (rowsDone >= ROWS) return 'Tombala!';
  if (rowsDone === 2) return 'İkinci çinko!';
  if (rowsDone === 1) return 'Birinci çinko!';
  return '';
}

/** Torbada kalan sayılar. */
export function remainingNumbers(drawn) {
  const set = new Set(drawn);
  const out = [];
  for (let n = 1; n <= TOMBALA_MAX; n += 1) {
    if (!set.has(n)) out.push(n);
  }
  return out;
}

/** Torbadan bir sayı çeker; torba boşsa null. */
export function drawNumber(drawn, rng = Math.random) {
  const left = remainingNumbers(drawn);
  if (left.length === 0) return null;
  return left[randomInt(left.length, rng)];
}

/** localStorage'dan gelen çekiliş listesini temizler. */
export function sanitizeDrawn(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.filter((n) => {
    if (!Number.isInteger(n) || n < 1 || n > TOMBALA_MAX || seen.has(n)) return false;
    seen.add(n);
    return true;
  });
}
