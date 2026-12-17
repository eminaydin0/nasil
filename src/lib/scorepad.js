/**
 * Yazboz motoru — 101, düşmeli okey, batak/king ve genel skor tablosu aynı durumu kullanır.
 * Saf mantık: React yok, Node testleri doğrudan import eder.
 *
 * Durum: { phase, names, teams, limit, start, low, rounds, wins }
 * El: { s: [oyuncu başına puan], pen?: ceza satırı, q?: artı/eksi düğmesiyle yazıldı }
 */

export const VARIANTS = {
  101: {
    low: true,
    counts: [2, 4],
    players: 4,
    limits: [5, 7, 9, 11, 13, 15, 0],
    limit: 11,
    teams: true,
  },
  okey: { low: false, counts: [2, 6], players: 4, start: 20 },
  batak: { low: false, counts: [2, 6], players: 4, order: true },
  skor: { low: false, counts: [2, 12], players: 2, order: true, quick: true },
};

const MAX_SCORE = 999999;

export function cleanScore(value) {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? Math.max(-MAX_SCORE, Math.min(MAX_SCORE, n)) : 0;
}

export function newPad(variant) {
  const v = VARIANTS[variant];
  return {
    phase: 'setup',
    names: Array(v.players).fill(''),
    teams: false,
    limit: v.limit ?? 0,
    start: v.start ?? 0,
    low: v.low,
    rounds: [],
    wins: Array(v.players).fill(0),
  };
}

/** localStorage'dan gelen durumu doğrular; bozuksa yeni yazboz açar. */
export function sanitizePad(variant, raw) {
  const v = VARIANTS[variant];
  const base = newPad(variant);
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.names)) return base;
  const names = raw.names.filter((n) => typeof n === 'string').map((n) => n.slice(0, 20)).slice(0, v.counts[1]);
  if (names.length < v.counts[0]) return base;
  const row = (list) => names.map((_, i) => cleanScore(list?.[i]));
  return {
    phase: ['setup', 'play', 'over'].includes(raw.phase) ? raw.phase : 'setup',
    names,
    teams: Boolean(v.teams && raw.teams),
    limit: v.limits?.includes(raw.limit) ? raw.limit : base.limit,
    start: v.start ? Math.max(1, cleanScore(raw.start) || v.start) : 0,
    low: v.order ? Boolean(raw.low) : v.low,
    rounds: Array.isArray(raw.rounds)
      ? raw.rounds
          .filter((r) => r && Array.isArray(r.s))
          .map((r) => ({ s: row(r.s), ...(r.pen ? { pen: true } : {}), ...(r.q ? { q: true } : {}) }))
      : [],
    wins: row(raw.wins).map((n) => Math.max(0, n)),
  };
}

export function displayName(pad, index) {
  return pad.names[index]?.trim() || `${pad.teams ? 'Takım' : 'Oyuncu'} ${index + 1}`;
}

/** Güncel toplamlar. Düşmeli okeyde başlangıçtan iner ve sıfırın altına düşmez. */
export function totals(pad) {
  return pad.names.map((_, i) =>
    pad.rounds.reduce((sum, round) => {
      const next = sum + (round.s[i] || 0);
      return pad.start ? Math.max(0, next) : next;
    }, pad.start)
  );
}

/** Ceza satırları el sayılmaz. */
export function handCount(pad) {
  return pad.rounds.filter((round) => !round.pen).length;
}

export function isOut(pad, total) {
  return pad.start > 0 && total <= 0;
}

/** Önde olanların sıra numaraları; henüz puan yazılmadıysa ya da herkes eşitse boş. */
export function leaderIndexes(pad) {
  if (!pad.rounds.length) return [];
  const list = totals(pad);
  const best = pad.low ? Math.min(...list) : Math.max(...list);
  const found = list.flatMap((total, i) => (total === best ? [i] : []));
  return found.length === list.length ? [] : found;
}

export function ranking(pad) {
  const list = totals(pad);
  return list
    .map((total, index) => ({ index, name: displayName(pad, index), total }))
    .sort((a, b) => (pad.low ? a.total - b.total : b.total - a.total));
}

/** Oyun kendiliğinden bitti mi: 101'de el sınırı doldu ya da düşmelide tek kişi kaldı. */
export function isFinished(pad) {
  if (pad.start) return totals(pad).filter((t) => t > 0).length <= 1;
  return pad.limit > 0 && handCount(pad) >= pad.limit;
}

function withFinish(pad) {
  return isFinished(pad) ? { ...pad, phase: 'over' } : pad;
}

export function addRound(pad, scores, extra = {}) {
  return withFinish({ ...pad, rounds: [...pad.rounds, { s: pad.names.map((_, i) => cleanScore(scores[i])), ...extra }] });
}

export function updateRound(pad, index, scores) {
  const rounds = pad.rounds.map((round, i) => (i === index ? { ...round, s: pad.names.map((_, p) => cleanScore(scores[p])) } : round));
  return withFinish({ ...pad, rounds });
}

export function removeRound(pad, index) {
  return { ...pad, rounds: pad.rounds.filter((_, i) => i !== index) };
}

/** Artı/eksi düğmesi: ardışık basışlar tek satırda toplanır. */
export function quickAdd(pad, player, delta) {
  const last = pad.rounds[pad.rounds.length - 1];
  const s = pad.names.map((_, i) => (last?.q ? last.s[i] : 0) + (i === player ? delta : 0));
  return { ...pad, rounds: [...(last?.q ? pad.rounds.slice(0, -1) : pad.rounds), { s: s.map(cleanScore), q: true }] };
}

/** Düşmeli okey eli: bitirenin puanı kalır, oyundaki diğerlerinden düşer. */
export function okeyRound(pad, winner, drop) {
  const list = totals(pad);
  return addRound(
    pad,
    list.map((total, i) => (i === winner || total <= 0 ? 0 : -drop))
  );
}

/** Aynı kadroyla yeni oyun; kazanan(lar)a gecenin hanesine bir yazılır. */
export function rematch(pad) {
  const won = new Set(leaderIndexes(pad));
  return { ...pad, phase: 'play', rounds: [], wins: pad.wins.map((n, i) => n + (won.has(i) ? 1 : 0)) };
}
