/**
 * İsim Şehir Hayvan masası — telefondan yazılan cevaplar ve otomatik puan (saf mantık).
 * Masayı kuran telefon durumu tutar; misafirler cevap yollar.
 */
import { SCORE_RULES, drawLetter, sanitizeState } from './isimSehirHayvan.js';

export const MAX_SEATS = 12;

export function sanitizeTable(raw, hostId) {
  const base = sanitizeState(raw);
  const value = raw && typeof raw === 'object' ? raw : {};
  const players = (Array.isArray(value.players) ? value.players : [])
    .filter((p) => p && typeof p.id === 'string' && ['host', 'local', 'remote'].includes(p.kind))
    .slice(0, MAX_SEATS)
    .map((p) => ({ id: p.id, name: String(p.name || '').slice(0, 20), kind: p.kind }));
  const answers = {};
  for (const p of players) if (value.answers?.[p.id]) answers[p.id] = cleanAnswers(value.answers[p.id], base.categories.length);
  const letter = typeof value.letter === 'string' ? value.letter : null;
  const phase = ['lobby', 'write', 'check', 'score', 'over'].includes(value.phase) ? value.phase : 'lobby';
  return {
    categories: base.categories,
    excluded: base.excluded,
    used: base.used,
    duration: base.duration,
    rounds: base.rounds,
    paper: Boolean(value.paper),
    room: typeof value.room === 'string' ? value.room : null,
    players: players.length ? players : [{ id: hostId, name: '', kind: 'host' }],
    phase: (phase === 'write' || phase === 'check') && !letter ? 'lobby' : phase,
    letter,
    round: Number(value.round) || 0,
    endsAt: Number(value.endsAt) || 0,
    answers,
    rejected: Array.isArray(value.rejected) ? value.rejected.filter((k) => typeof k === 'string') : [],
  };
}

export function cleanAnswers(list, count) {
  return Array.from({ length: count }, (_, i) => String(list?.[i] ?? '').replace(/\s+/g, ' ').trim().slice(0, 40));
}

const lower = (text) => String(text || '').trim().toLocaleLowerCase('tr-TR');

export function startsWith(answer, letter) {
  return lower(answer).startsWith(lower(letter));
}

export const seatName = (player, index) => player.name.trim() || `Oyuncu ${index + 1}`;

export function seat(table, { id, name, kind }) {
  const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
  const found = table.players.find((p) => p.id === id);
  if (found) {
    if (found.kind !== kind || !clean || found.name === clean) return table;
    return { ...table, players: table.players.map((p) => (p.id === id ? { ...p, name: clean } : p)) };
  }
  if (table.players.length >= MAX_SEATS) return table;
  return { ...table, players: [...table.players, { id, name: clean, kind }] };
}

export function unseat(table, id) {
  return { ...table, players: table.players.filter((p) => p.id !== id) };
}

/** Yeni harf; harfler bittiyse liste baştan başlar. */
export function nextLetter(table, now, rng = Math.random) {
  let { used } = table;
  let letter = drawLetter({ excluded: table.excluded, used }, rng);
  if (!letter) {
    used = [];
    letter = drawLetter({ excluded: table.excluded, used }, rng);
  }
  if (!letter) return table;
  return {
    ...table,
    phase: 'write',
    letter,
    used: [...used, letter],
    round: table.round + 1,
    endsAt: now + table.duration * 1000,
    answers: {},
    rejected: [],
  };
}

export function submit(table, id, answers) {
  if (!['write', 'check'].includes(table.phase) || !table.players.some((p) => p.id === id)) return table;
  return { ...table, answers: { ...table.answers, [id]: cleanAnswers(answers, table.categories.length) } };
}

export const rejectKey = (id, c) => `${id}:${c}`;

export function toggleReject(table, id, c) {
  const key = rejectKey(id, c);
  return {
    ...table,
    rejected: table.rejected.includes(key) ? table.rejected.filter((k) => k !== key) : [...table.rejected, key],
  };
}

/** { [oyuncuId]: { points: [kategori puanları], total } } — farklı 10, aynı 5, boş/yanlış 0 */
export function roundScores(table) {
  const valid = (id, c) => {
    const answer = table.answers[id]?.[c];
    return answer && startsWith(answer, table.letter) && !table.rejected.includes(rejectKey(id, c)) ? lower(answer) : null;
  };
  const out = {};
  for (const { id } of table.players) {
    const points = table.categories.map((_, c) => {
      const mine = valid(id, c);
      if (!mine) return SCORE_RULES.empty;
      return table.players.some((p) => p.id !== id && valid(p.id, c) === mine) ? SCORE_RULES.shared : SCORE_RULES.unique;
    });
    out[id] = { points, total: points.reduce((a, b) => a + b, 0) };
  }
  return out;
}

/** Turu puan tablosuna işler. manual verilirse (kâğıt) o puanlar yazılır. */
export function closeRound(table, manual = null) {
  const auto = manual ? null : roundScores(table);
  const scores = Object.fromEntries(table.players.map((p, i) => [p.id, manual ? Number(manual[i]) || 0 : auto[p.id].total]));
  return { ...table, phase: 'score', rounds: [...table.rounds, { letter: table.letter, scores }], answers: {}, rejected: [] };
}

export function freshGame(table) {
  return { ...table, phase: 'lobby', letter: null, used: [], rounds: [], answers: {}, rejected: [] };
}
