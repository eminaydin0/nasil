import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { applyChecks } from '../../../lib/ishGame';
import { STATUS, checkKey, foldWord, isFinal, serverKey, toCheck } from '../../../lib/ishWords';

const DEBOUNCE_MS = 350; // cevaplar art arda gelir; tek istekte toplanır
const POLL_MS = 2500; // AI arka planda sürüyorsa tekrar sorma aralığı
const MAX_POLLS = 4; // sonra "hakem karar versin"
const MAX_FAILURES = 3; // sonra eski kurala dönülür (harfe uyan sayılır, hakem düzeltir)

async function requestChecks(letter, items) {
  try {
    const call = supabase.functions.invoke('validate-words', { body: { letter, items } });
    const timeout = new Promise((resolve) => setTimeout(() => resolve({ error: new Error('timeout') }), 9000));
    const { data, error } = await Promise.race([call, timeout]);
    return !error && Array.isArray(data?.results) ? data.results : null;
  } catch {
    return null;
  }
}

/**
 * Masayı kuran telefonda, kontrol aşamasında cevapları sunucuya doğrulatır ve kararları masaya yazar.
 * Kararlar masa durumuyla birlikte yayınlandığı için misafirler de görür. Oyun hiçbir zaman beklemez:
 * sunucu yoksa ya da yavaşsa masa eski hakemli puanlamayla devam eder.
 * @returns {{ waiting: number, offline: boolean }}
 */
export function useWordChecks(table, setTable) {
  const { phase, paper, round, letter, categories, answers, checks } = table;
  const active = phase === 'check' && !paper;
  const run = useRef({ round: -1, inflight: new Set(), polls: new Map(), dueAt: new Map(), failures: 0 });
  const [tick, setTick] = useState(0);
  const [offlineRound, setOfflineRound] = useState(null);
  const offline = active && offlineRound === round;

  useEffect(() => {
    if (!active) return undefined;
    if (run.current.round !== round) {
      run.current = { round, inflight: new Set(), polls: new Map(), dueAt: new Map(), failures: 0 };
    }
    const state = run.current;
    if (state.failures >= MAX_FAILURES) return undefined;

    const now = Date.now();
    const need = new Map();
    for (const list of Object.values(answers)) {
      list.forEach((answer, c) => {
        if (!foldWord(answer) || c >= categories.length) return;
        const ck = checkKey(c, answer);
        if (need.has(ck) || state.inflight.has(ck) || isFinal(checks[ck])) return;
        if ((state.dueAt.get(ck) || 0) > now) return;
        need.set(ck, { c, answer });
      });
    }
    if (!need.size) return undefined;

    const timer = window.setTimeout(async () => {
      const batch = [...need.entries()];
      batch.forEach(([ck]) => state.inflight.add(ck));
      const results = await requestChecks(letter, batch.map(([, n]) => ({ category: categories[n.c], answer: n.answer })));
      batch.forEach(([ck]) => state.inflight.delete(ck));
      if (run.current !== state) return; // tur değişti

      if (!results) {
        state.failures += 1;
        if (state.failures >= MAX_FAILURES) setOfflineRound(round);
        else window.setTimeout(() => setTick((n) => n + 1), 1500 * state.failures);
        return;
      }
      state.failures = 0;
      const byKey = new Map(results.filter(Boolean).map((r) => [r.key, r]));
      const next = {};
      let pollAgain = false;
      for (const [ck, n] of batch) {
        const res = byKey.get(serverKey(categories[n.c], n.answer));
        if (!res) continue;
        if (res.status !== STATUS.checking) {
          // Doğru yazılış bu oyuncunun cevabına göre işaretlenir (sunucu "Fırat" ile "Fırat Nehri"ni tek sonuçta toplar)
          next[ck] = toCheck({ ...res, answer: n.answer });
          continue;
        }
        const polls = (state.polls.get(ck) || 0) + 1;
        state.polls.set(ck, polls);
        if (polls >= MAX_POLLS) {
          next[ck] = { s: STATUS.review, r: 'AI zamanında yanıt vermedi, hakem karar versin', src: 'ai' };
        } else {
          next[ck] = { s: STATUS.checking, r: 'Kontrol ediliyor' };
          state.dueAt.set(ck, Date.now() + POLL_MS);
          pollAgain = true;
        }
      }
      if (Object.keys(next).length) setTable((t) => applyChecks(t, round, next));
      if (pollAgain) window.setTimeout(() => setTick((n) => n + 1), POLL_MS + 50);
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [active, round, letter, categories, answers, checks, tick, setTable]);

  const waiting = active
    ? Object.values(answers).reduce(
        (sum, list) => sum + list.filter((answer, c) => foldWord(answer) && !isFinal(checks[checkKey(c, answer)])).length,
        0
      )
    : 0;
  return { waiting: offline ? 0 : waiting, offline };
}
