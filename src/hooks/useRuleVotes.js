import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { applyVoteChange, castRuleVote, fetchRuleVotes, getMyVotes } from '../lib/ruleVotes';

/** Bir oyunun tüm kural adımları için oy durumu. available=false iken arayüz hiç görünmez. */
export function useRuleVotes(gameId) {
  const [state, setState] = useState({ available: false, counts: {}, mine: {} });
  const [pending, setPending] = useState(null);

  useEffect(() => {
    if (!gameId) return undefined;
    let cancelled = false;
    fetchRuleVotes(gameId).then(({ available, counts }) => {
      if (!cancelled) setState({ available, counts, mine: getMyVotes(gameId) });
    });
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  const vote = useCallback(async (ruleIndex, value) => {
    if (pending !== null) return;
    const previous = state.mine[ruleIndex] || 0;
    const next = previous === value ? 0 : value;
    setPending(ruleIndex);
    setState((s) => ({
      ...s,
      counts: applyVoteChange(s.counts, ruleIndex, previous, next),
      mine: { ...s.mine, [ruleIndex]: next },
    }));
    const ok = await castRuleVote(gameId, ruleIndex, next);
    if (!ok) {
      setState((s) => ({
        ...s,
        counts: applyVoteChange(s.counts, ruleIndex, next, previous),
        mine: { ...s.mine, [ruleIndex]: previous },
      }));
      toast.error('Oy kaydedilemedi, tekrar dene.');
    }
    setPending(null);
  }, [gameId, pending, state.mine]);

  return { ...state, pending, vote };
}
