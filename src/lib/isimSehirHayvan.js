/**
 * İsim Şehir Hayvan — saf mantık (Node testleri doğrudan import eder).
 */

/** Türk alfabesi. Ğ ile kelime başlamaz; J ve Ğ varsayılan olarak kapalıdır. */
export const ALPHABET = [
  'A', 'B', 'C', 'Ç', 'D', 'E', 'F', 'G', 'Ğ', 'H', 'I', 'İ', 'J', 'K', 'L',
  'M', 'N', 'O', 'Ö', 'P', 'R', 'S', 'Ş', 'T', 'U', 'Ü', 'V', 'Y', 'Z',
];

export const DEFAULT_EXCLUDED = ['Ğ', 'J'];

export const DEFAULT_CATEGORIES = ['İsim', 'Şehir', 'Hayvan', 'Bitki', 'Eşya', 'Ülke'];

export const EXTRA_CATEGORIES = ['Meslek', 'Ünlü', 'Yemek', 'Renk', 'Marka', 'Film', 'Spor', 'Nehir / Dağ'];

export const MAX_CATEGORIES = 10;
export const MAX_PLAYERS = 12;

export const DURATIONS = [60, 90, 120, 180];

/** Temel puanlar: farklı cevap 10, başkasıyla aynı 5, boş 0. Bölüşüm kuralı ishGame.js roundScores'ta. */
export const SCORE_RULES = { unique: 10, shared: 5, empty: 0 };

export function availableLetters(excluded = DEFAULT_EXCLUDED) {
  const ex = new Set(excluded);
  return ALPHABET.filter((letter) => !ex.has(letter));
}

/**
 * Harf çeker. noRepeat açıksa daha önce çıkanlar atlanır; hepsi çıktıysa null döner.
 */
export function drawLetter({ excluded = DEFAULT_EXCLUDED, used = [], noRepeat = true } = {}, rng = Math.random) {
  const usedSet = new Set(used);
  const pool = availableLetters(excluded).filter((letter) => !noRepeat || !usedSet.has(letter));
  if (pool.length === 0) return null;
  return pool[Math.floor(rng() * pool.length)];
}

export function cleanCategory(name) {
  return String(name || '').replace(/\s+/g, ' ').trim().slice(0, 24);
}

/** Kategori ekler; boş, tekrar ya da sınır aşımıysa listeyi değiştirmez. */
export function addCategory(list, name) {
  const value = cleanCategory(name);
  if (!value || list.length >= MAX_CATEGORIES) return list;
  const lower = value.toLocaleLowerCase('tr-TR');
  if (list.some((item) => item.toLocaleLowerCase('tr-TR') === lower)) return list;
  return [...list, value];
}

/** Oyuncunun toplam puanı. rounds: [{ letter, scores: { [playerId]: number } }] */
export function playerTotal(rounds, playerId) {
  return rounds.reduce((sum, round) => sum + (Number(round.scores?.[playerId]) || 0), 0);
}

/** Lider(ler)in id listesi; kimse puan almadıysa boş. */
export function leaders(rounds, players) {
  const totals = players.map((p) => ({ id: p.id, total: playerTotal(rounds, p.id) }));
  const best = Math.max(0, ...totals.map((t) => t.total));
  if (best <= 0) return [];
  return totals.filter((t) => t.total === best).map((t) => t.id);
}

/** localStorage'dan gelen durumu doğrular; bozuk alanlar varsayılana döner. */
/** Turun en çok güldüren cevabı (İsim Şehir masası 😂 oylaması): { who, cat, answer, n } */
function cleanFunny(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.answer !== 'string' || !raw.answer.trim()) return null;
  return {
    who: String(raw.who || '').slice(0, 20),
    cat: String(raw.cat || '').slice(0, 30),
    answer: raw.answer.slice(0, 40),
    n: Math.max(1, Math.min(99, Math.round(Number(raw.n)) || 1)),
  };
}

export function sanitizeState(raw) {
  const value = raw && typeof raw === 'object' ? raw : {};
  const letters = new Set(ALPHABET);

  const categories = Array.isArray(value.categories)
    ? value.categories.map(cleanCategory).filter(Boolean).slice(0, MAX_CATEGORIES)
    : [];

  const players = Array.isArray(value.players)
    ? value.players
        .filter((p) => p && typeof p.id === 'string')
        .map((p) => ({ id: p.id, name: String(p.name || '').slice(0, 20) }))
        .slice(0, MAX_PLAYERS)
    : [];

  const rounds = Array.isArray(value.rounds)
    ? value.rounds
        .filter((r) => r && letters.has(r.letter))
        .map((r) => {
          const round = { letter: r.letter, scores: r.scores && typeof r.scores === 'object' ? r.scores : {} };
          const funny = cleanFunny(r.funny);
          return funny ? { ...round, funny } : round;
        })
    : [];

  return {
    categories: categories.length ? categories : DEFAULT_CATEGORIES,
    excluded: Array.isArray(value.excluded) ? value.excluded.filter((l) => letters.has(l)) : DEFAULT_EXCLUDED,
    used: Array.isArray(value.used) ? value.used.filter((l) => letters.has(l)) : [],
    noRepeat: value.noRepeat !== false,
    autoStart: value.autoStart !== false,
    duration: DURATIONS.includes(value.duration) ? value.duration : 90,
    players: players.length
      ? players
      : [
          { id: 'p1', name: 'Oyuncu 1' },
          { id: 'p2', name: 'Oyuncu 2' },
          { id: 'p3', name: 'Oyuncu 3' },
        ],
    rounds,
  };
}
