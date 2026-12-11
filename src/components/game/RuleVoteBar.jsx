import { ThumbsUp, Shuffle, PenLine } from 'lucide-react';
import { openHouseRuleComposer } from '../../lib/ruleVotes';

export default function RuleVoteBar({ ruleIndex, counts, myVote, pending, onVote }) {
  const up = counts?.up || 0;
  const down = counts?.down || 0;
  const busy = pending === ruleIndex;

  return (
    <div className="rule-vote mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs print:hidden">
      <span className="basis-full sm:basis-auto text-warm-500 mr-0.5">Sizde de böyle mi?</span>
      <button
        type="button"
        onClick={() => onVote(ruleIndex, 1)}
        disabled={busy}
        aria-pressed={myVote === 1}
        className={`rule-vote__btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full border transition-colors ${
          myVote === 1
            ? 'rule-vote__btn--on border-emerald-500 text-emerald-600 bg-emerald-50'
            : 'border-warm-200 text-warm-600 hover:bg-warm-100'
        }`}
      >
        <ThumbsUp size={13} className={myVote === 1 ? 'fill-current' : ''} aria-hidden="true" />
        Evet{up > 0 && <span className="tabular-nums font-semibold">{up}</span>}
      </button>
      <button
        type="button"
        onClick={() => onVote(ruleIndex, -1)}
        disabled={busy}
        aria-pressed={myVote === -1}
        className={`rule-vote__btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full border transition-colors ${
          myVote === -1
            ? 'rule-vote__btn--alt border-orange-500 text-orange-600 bg-orange-50'
            : 'border-warm-200 text-warm-600 hover:bg-warm-100'
        }`}
      >
        <Shuffle size={13} aria-hidden="true" />
        Bizde farklı{down > 0 && <span className="tabular-nums font-semibold">{down}</span>}
      </button>
      {myVote === -1 && (
        <button
          type="button"
          onClick={() => openHouseRuleComposer(ruleIndex)}
          className="inline-flex items-center gap-1 px-2 py-1 font-semibold text-orange-600 hover:text-orange-700"
        >
          <PenLine size={13} aria-hidden="true" />
          Nasıl oynuyorsunuz? Yaz
        </button>
      )}
    </div>
  );
}
