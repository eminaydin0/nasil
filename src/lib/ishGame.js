/**
 * İsim Şehir Hayvan masası — telefondan yazılan cevaplar ve otomatik puan (saf mantık).
 * Masayı kuran telefon durumu tutar; misafirler cevap yollar.
 */
import { SCORE_RULES, drawLetter, sanitizeState } from './isimSehirHayvan.js';
import { STATUS, checkKey, foldWord, letterMatches, sanitizeChecks } from './ishWords.js';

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
    // Oda sohbeti ve emoji tepkileri; masayı kuran kapatabilir
    chat: value.chat !== false,
    room: typeof value.room === 'string' ? value.room : null,
    players: players.length ? players : [{ id: hostId, name: '', kind: 'host' }],
    phase: (phase === 'write' || phase === 'check') && !letter ? 'lobby' : phase,
    letter,
    round: Number(value.round) || 0,
    endsAt: Number(value.endsAt) || 0,
    answers,
    rejected: keyList(value.rejected),
    accepted: keyList(value.accepted),
    checks: sanitizeChecks(value.checks),
    // Sonuç gösterimi: -1 "cevaplar alındı", 0..n-1 kategori kategori, n tur özeti
    reveal: Number.isInteger(value.reveal) ? Math.max(-1, Math.min(base.categories.length, value.reveal)) : -1,
    // "Stop" diyen ilk kişi ve bitirenler: biri bitirince süre kısalır, herkes bitirince tur kapanır
    stopBy: typeof value.stopBy === 'string' ? value.stopBy : null,
    done: keyList(value.done).filter((id) => id === 'kagit' || players.some((p) => p.id === id)),
    // İlk harften önce ve tur arası: "hazırım" diyenler; herkes hazırsa startsAt'te (masayı kuranın saati) yeni harf çekilir
    ready: keyList(value.ready).filter((id) => players.some((p) => p.id === id)),
    startsAt: ['lobby', 'score', 'over'].includes(phase) ? Number(value.startsAt) || 0 : 0,
    // Sonuç gösteriminde 😂: { "oyuncuId:kategori": [gülenlerin kimlikleri] }
    laughs: cleanLaughs(value.laughs, players),
  };
}

function cleanLaughs(raw, players) {
  if (!raw || typeof raw !== 'object') return {};
  const ids = new Set(players.map((p) => p.id));
  const out = {};
  for (const [key, list] of Object.entries(raw).slice(0, 200)) {
    if (!ids.has(key.slice(0, key.lastIndexOf(':'))) || !Array.isArray(list)) continue;
    const voters = [...new Set(list.filter((v) => ids.has(v)))];
    if (voters.length) out[key] = voters;
  }
  return out;
}

/** Hazır beklenen aşamalar: oyun başı (lobi), iki tur arası ve oyun sonu (yeni oyun). */
export const waitsReady = (table) => ['lobby', 'score', 'over'].includes(table.phase);

/** Hazır sayımı bitti: oyun sonundaysa puanlar sıfırlanıp yeni oyunun ilk harfi çekilir. */
export function startNext(table, now) {
  if (!waitsReady(table) || !table.startsAt) return table;
  return nextLetter(table.phase === 'over' ? freshGame(table) : table, now);
}

/** Oyunu erkenden bitirir; başlamış bir hazır sayımı varsa iptal olur. */
export const endGame = (table) => ({ ...table, phase: 'over', ready: [], startsAt: 0 });

/** Herkes hazır dedikten sonra yeni harfe kadar geçen süre. */
export const START_DELAY = 5000;

/**
 * Tur arasında bir oyuncu hazır dedi (ya da vazgeçti). `needed` beklenen oyuncu kimlikleri:
 * hepsi hazırsa 5 saniyelik geri sayım başlar. Geri sayım başladıktan sonra değişmez.
 */
export function setReady(table, id, on, needed, now) {
  if (!waitsReady(table) || table.startsAt || !table.players.some((p) => p.id === id)) return table;
  const ready = on ? [...new Set([...table.ready, id])] : table.ready.filter((x) => x !== id);
  const all = needed.length > 0 && needed.every((n) => ready.includes(n));
  return { ...table, ready, startsAt: all ? now + START_DELAY : 0 };
}

/** Masayı kuran beklemeden geri sayımı başlatır. */
export function startSoon(table, now) {
  if (!waitsReady(table) || table.startsAt) return table;
  return { ...table, startsAt: now + START_DELAY };
}

/** Biri bitirince kalan süre en çok tur süresinin yarısı olur (90 sn'lik turda 45 sn). */
export const rushSeconds = (duration) => Math.ceil(duration / 2);

/**
 * Bir oyuncu "Stop! Bitirdim" dedi. Tur hemen bitmez: kalan süre turun yarısından
 * fazlaysa yarıya iner, diğerleri yazmaya devam eder. Telefondan oynayan herkes
 * bitirdiyse tur kapanır. Kâğıt modunda id 'kagit' olur: ikinci basışta tur kapanır.
 */
export function callStop(table, id, now) {
  if (table.phase !== 'write') return table;
  if (id === 'kagit' && table.stopBy) return { ...table, phase: 'check' };
  const done = table.done.includes(id) ? table.done : [...table.done, id];
  if (id !== 'kagit' && table.players.every((p) => done.includes(p.id))) return { ...table, done, phase: 'check' };
  return {
    ...table,
    done,
    stopBy: table.stopBy || id,
    endsAt: Math.min(table.endsAt || Infinity, now + rushSeconds(table.duration) * 1000),
  };
}

/** Sonuç gösteriminde adım: yalnız kontrol aşamasında, sınırlar içinde. */
export function setReveal(table, step) {
  if (table.phase !== 'check') return table;
  return { ...table, reveal: Math.max(-1, Math.min(table.categories.length, step)) };
}

const keyList = (list) => (Array.isArray(list) ? list.filter((k) => typeof k === 'string').slice(0, 200) : []);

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
    accepted: [],
    checks: {},
    reveal: -1,
    stopBy: null,
    done: [],
    ready: [],
    startsAt: 0,
    laughs: {},
  };
}

export function submit(table, id, answers) {
  if (!['write', 'check'].includes(table.phase) || !table.players.some((p) => p.id === id)) return table;
  // Bitirdim diyen, tur sürerken cevabını değiştiremez
  if (table.phase === 'write' && table.done.includes(id) && table.answers[id]) return table;
  return { ...table, answers: { ...table.answers, [id]: cleanAnswers(answers, table.categories.length) } };
}

export const rejectKey = (id, c) => `${id}:${c}`;

const without = (list, key) => list.filter((k) => k !== key);

export function toggleReject(table, id, c) {
  const key = rejectKey(id, c);
  return {
    ...table,
    rejected: table.rejected.includes(key) ? without(table.rejected, key) : [...table.rejected, key],
  };
}

/**
 * Bir cevabın bu turdaki durumu.
 * counts: puana girer mi; check: sunucu kararı; manual: masayı kuran değiştirdi mi; same: karşılaştırma anahtarı.
 * Sunucu kararı yoksa (çevrimdışı, fonksiyon kurulmamış) eski kural geçer: harfe uyan her cevap sayılır.
 */
export function answerState(table, id, c) {
  const answer = table.answers[id]?.[c];
  const folded = foldWord(answer);
  if (!folded) return { counts: false, empty: true, check: null, manual: false, same: '' };
  const key = rejectKey(id, c);
  const check = table.checks?.[checkKey(c, answer)] || null;
  // Aynı kelimenin farklı yazılışları (Fırat / Fırat Nehri, Eşk / Eşek) doğru yazılışla karşılaştırılır
  const same = check?.c ? foldWord(check.c) : folded;
  if (table.rejected.includes(key)) return { counts: false, check, manual: true, same };
  if (table.accepted?.includes(key)) return { counts: true, check, manual: true, same };
  const counts = check ? check.s === STATUS.valid : letterMatches(answer, table.letter);
  return { counts, check, manual: false, same };
}

/** Masayı kuranın kararı: sayılan cevabı düşürür, sayılmayanı (belirsiz, AI'ın reddettiği) kabul eder. Tekrar dokunmak geri alır. */
export function toggleAnswer(table, id, c) {
  const key = rejectKey(id, c);
  const accepted = table.accepted || [];
  if (table.rejected.includes(key)) return { ...table, rejected: without(table.rejected, key) };
  if (accepted.includes(key)) return { ...table, accepted: without(accepted, key) };
  return answerState(table, id, c).counts
    ? { ...table, rejected: [...table.rejected, key] }
    : { ...table, accepted: [...accepted, key] };
}

/** Sunucu kararlarını masaya işler (yalnız aynı turdaysa). */
export function applyChecks(table, round, checks) {
  if (table.round !== round || !['check', 'write'].includes(table.phase)) return table;
  return { ...table, checks: { ...table.checks, ...checks } };
}

/** { [oyuncuId]: { points: [kategori puanları], total } } — Kuraline kuralı, her kategori ayrı:
 *  1. Farklı (tek) cevap 10, başkasıyla aynı cevap 5, boş/geçersiz 0.
 *  2. Aynı yazanların kaybettiği 5'ler, farklı yazanlara eşit bölünür (farklı yazan yoksa kimseye gitmez).
 *  3. Boş ya da geçersiz bırakanın 10'u, doğru yazan herkese eşit bölünür.
 *  Ör. Ankara / Ankara / Adana → 5, 5, 20 · Ankara / boş / boş → 30, 0, 0 · Ankara / Adana / boş → 15, 15, 0
 *  Bölüşümde küsurat yuvarlanır. Karşılaştırma normalize anahtarla: "Emin" ile "emın" aynı cevaptır. */
export function roundScores(table) {
  const { players } = table;
  // kinds: unique | shared | empty | invalid — gösterimde "Tek / Aynı / Boş / Geçersiz" etiketi
  const out = Object.fromEntries(players.map(({ id }) => [id, { points: [], kinds: [], total: 0 }]));
  table.categories.forEach((_, c) => {
    const key = {};
    const seen = {};
    const blank = {};
    for (const { id } of players) {
      const state = answerState(table, id, c);
      blank[id] = Boolean(state.empty);
      key[id] = state.counts ? state.same : null;
      if (key[id]) seen[key[id]] = (seen[key[id]] || 0) + 1;
    }
    const writers = players.filter((p) => key[p.id]);
    const unique = writers.filter((p) => seen[key[p.id]] === 1).length;
    const shared = writers.length - unique;
    const empty = players.length - writers.length;
    const fromShared = unique ? (shared * (SCORE_RULES.unique - SCORE_RULES.shared)) / unique : 0;
    const fromEmpty = writers.length ? (empty * SCORE_RULES.unique) / writers.length : 0;
    for (const { id } of players) {
      const points = !key[id]
        ? SCORE_RULES.empty
        : (seen[key[id]] === 1 ? SCORE_RULES.unique + fromShared : SCORE_RULES.shared) + fromEmpty;
      out[id].points.push(Math.round(points));
      out[id].kinds.push(!key[id] ? (blank[id] ? 'empty' : 'invalid') : seen[key[id]] === 1 ? 'unique' : 'shared');
    }
  });
  for (const id of Object.keys(out)) out[id].total = out[id].points.reduce((a, b) => a + b, 0);
  return out;
}

/** Turu puan tablosuna işler. manual verilirse (kâğıt) o puanlar yazılır. */
export function closeRound(table, manual = null) {
  const auto = manual ? null : roundScores(table);
  const scores = Object.fromEntries(table.players.map((p, i) => [p.id, manual ? Number(manual[i]) || 0 : auto[p.id].total]));
  const funny = manual ? null : topLaugh(table);
  const closed = { letter: table.letter, scores, ...(funny ? { funny } : {}) };
  return { ...table, phase: 'score', rounds: [...table.rounds, closed], answers: {}, rejected: [], accepted: [], checks: {}, reveal: -1, ready: [], startsAt: 0, laughs: {} };
}

export function freshGame(table) {
  return { ...table, phase: 'lobby', letter: null, used: [], rounds: [], answers: {}, rejected: [], accepted: [], checks: {}, reveal: -1, ready: [], startsAt: 0, laughs: {} };
}

/**
 * 😂: sonuçlar gösterilirken bir oyuncu başkasının cevabına güler (ya da vazgeçer).
 * Kendi cevabına ve boş cevaba gülünmez. on verilmezse durum tersine döner.
 */
export function toggleLaugh(table, voter, id, c, on) {
  if (table.phase !== 'check' || voter === id) return table;
  if (!table.players.some((p) => p.id === voter) || !table.players.some((p) => p.id === id)) return table;
  if (!foldWord(table.answers[id]?.[c])) return table;
  const key = rejectKey(id, c);
  const list = table.laughs?.[key] || [];
  const has = list.includes(voter);
  const want = on === undefined ? !has : Boolean(on);
  if (want === has) return table;
  const laughs = { ...table.laughs };
  const next = want ? [...list, voter] : list.filter((v) => v !== voter);
  if (next.length) laughs[key] = next;
  else delete laughs[key];
  return { ...table, laughs };
}

export const laughCount = (table, id, c) => table.laughs?.[rejectKey(id, c)]?.length || 0;

/** Bu turda en çok güldüren cevap: { who, cat, answer, n } ya da null. Eşitlikte önce gelen kategori. */
export function topLaugh(table) {
  let best = null;
  table.players.forEach((player, i) => {
    table.categories.forEach((cat, c) => {
      const n = laughCount(table, player.id, c);
      const answer = table.answers[player.id]?.[c];
      if (!n || !answer) return;
      if (!best || n > best.n || (n === best.n && c < best.c)) best = { who: seatName(player, i), cat, answer, n, c };
    });
  });
  return best && { who: best.who, cat: best.cat, answer: best.answer, n: best.n };
}

/** Oyunun en çok güldüren cevabı ("Gecenin cevabı"): turlardan en çok 😂 alan, eşitlikte sonraki tur. */
export function gameHighlight(rounds) {
  let best = null;
  for (const round of rounds) if (round.funny && (!best || round.funny.n >= best.n)) best = { ...round.funny, letter: round.letter };
  return best;
}
