import { supabase } from './supabase';

const VOTER_KEY = 'kuraline_voter_key_v1';
const MY_VOTES_KEY = 'kuraline_rule_votes_v1';

/** "Bizde farklı" tıklanınca yorum kutusunu ev kuralı modunda açar. */
export const HOUSE_RULE_EVENT = 'kuraline:house-rule';

export function openHouseRuleComposer(ruleIndex = null) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(HOUSE_RULE_EVENT, { detail: { ruleIndex } }));
}

/** Tarayıcıya özel anonim oy anahtarı (kişisel veri içermez). */
export function getVoterKey() {
  if (typeof window === 'undefined') return null;
  try {
    let key = localStorage.getItem(VOTER_KEY);
    if (!key || key.length < 16) {
      key = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(VOTER_KEY, key);
    }
    return key;
  } catch {
    return null;
  }
}

function readMyVotes() {
  try {
    const raw = JSON.parse(localStorage.getItem(MY_VOTES_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

export function getMyVotes(gameId) {
  const all = readMyVotes();
  const prefix = `${gameId}:`;
  const mine = {};
  for (const [key, vote] of Object.entries(all)) {
    if (key.startsWith(prefix) && (vote === 1 || vote === -1)) mine[Number(key.slice(prefix.length))] = vote;
  }
  return mine;
}

function saveMyVote(gameId, ruleIndex, vote) {
  try {
    const all = readMyVotes();
    const key = `${gameId}:${ruleIndex}`;
    if (vote === 0) delete all[key];
    else all[key] = vote;
    localStorage.setItem(MY_VOTES_KEY, JSON.stringify(all));
  } catch {
    /* depolama kapalıysa oy yine sunucuya gider */
  }
}

/**
 * Bir oyunun kural oylarını getirir.
 * available=false: SQL henüz çalıştırılmamış ya da fonksiyon yok; arayüz gizlenir.
 */
export async function fetchRuleVotes(gameId) {
  const { data, error } = await supabase.rpc('rule_vote_counts', { p_game_id: gameId });
  if (error) return { available: false, counts: {} };
  const counts = {};
  for (const row of data || []) {
    counts[row.rule_index] = { up: Number(row.up) || 0, down: Number(row.down) || 0 };
  }
  return { available: true, counts };
}

/** vote: 1, -1 ya da 0 (geri al). Başarılıysa true. */
export async function castRuleVote(gameId, ruleIndex, vote) {
  const voterKey = getVoterKey();
  if (!voterKey) return false;
  const { error } = await supabase.rpc('cast_rule_vote', {
    p_game_id: gameId,
    p_rule_index: ruleIndex,
    p_voter_key: voterKey,
    p_vote: vote,
  });
  if (error) return false;
  saveMyVote(gameId, ruleIndex, vote);
  return true;
}

/** Oy değişince sayaçları yerelde günceller (iyimser güncelleme). */
export function applyVoteChange(counts, ruleIndex, previous, next) {
  const current = counts[ruleIndex] || { up: 0, down: 0 };
  const updated = { ...current };
  if (previous === 1) updated.up = Math.max(0, updated.up - 1);
  if (previous === -1) updated.down = Math.max(0, updated.down - 1);
  if (next === 1) updated.up += 1;
  if (next === -1) updated.down += 1;
  return { ...counts, [ruleIndex]: updated };
}
