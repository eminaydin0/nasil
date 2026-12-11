/**
 * Sessiz Sinema — saf mantık (Node testleri doğrudan import eder).
 */
import { SESSIZ_SINEMA_KARTLARI } from '../data/sessizSinemaKartlari.js';

export const SS_CATEGORIES = Object.keys(SESSIZ_SINEMA_KARTLARI);
export const SS_DEFAULT_CATEGORIES = ['Film', 'Dizi', 'Kitap', 'Şarkı'];
export const SS_DURATIONS = [60, 90, 120, 180];
export const SS_MIN_TEAMS = 2;
export const SS_MAX_TEAMS = 4;

/** Anlatıcının parmakla göstereceği kelime sayısı. */
export function wordCount(title) {
  return String(title || '').trim().split(/\s+/).filter(Boolean).length;
}

export function cardKey(card) {
  return `${card.category}::${card.title}`;
}

/**
 * Seçili kategorilerden, daha önce çıkmamış bir kart çeker.
 * Havuz tükenmişse { card: null, exhausted: true } döner.
 */
export function pickCard({ categories, used = [] }, rng = Math.random, deck = SESSIZ_SINEMA_KARTLARI) {
  const usedSet = new Set(used);
  const pool = [];
  for (const category of categories) {
    for (const title of deck[category] || []) {
      const card = { category, title };
      if (!usedSet.has(cardKey(card))) pool.push(card);
    }
  }
  if (pool.length === 0) return { card: null, exhausted: true };
  const card = pool[Math.floor(rng() * pool.length)];
  return { card: { ...card, words: wordCount(card.title) }, exhausted: false };
}

export function poolSize(categories, deck = SESSIZ_SINEMA_KARTLARI) {
  return categories.reduce((sum, c) => sum + (deck[c]?.length || 0), 0);
}

export function defaultTeams() {
  return [
    { name: 'Takım A', score: 0 },
    { name: 'Takım B', score: 0 },
  ];
}

/** localStorage'dan gelen durumu doğrular. */
export function sanitizeState(raw) {
  const value = raw && typeof raw === 'object' ? raw : {};
  const known = new Set(SS_CATEGORIES);
  const categories = Array.isArray(value.categories) ? value.categories.filter((c) => known.has(c)) : [];
  const teams = Array.isArray(value.teams)
    ? value.teams
        .filter((t) => t && typeof t.name === 'string')
        .map((t) => ({ name: t.name.slice(0, 20), score: Math.max(0, Math.floor(Number(t.score)) || 0) }))
        .slice(0, SS_MAX_TEAMS)
    : [];
  const safeTeams = teams.length >= SS_MIN_TEAMS ? teams : defaultTeams();
  const turn = Number.isInteger(value.turn) && value.turn >= 0 ? value.turn % safeTeams.length : 0;

  return {
    categories: categories.length ? categories : SS_DEFAULT_CATEGORIES,
    duration: SS_DURATIONS.includes(value.duration) ? value.duration : 90,
    teams: safeTeams,
    turn,
    used: Array.isArray(value.used) ? value.used.filter((k) => typeof k === 'string') : [],
  };
}
