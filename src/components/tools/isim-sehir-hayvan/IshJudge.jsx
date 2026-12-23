import { Check, Gavel, X } from 'lucide-react';
import { answerState, seatName } from '../../../lib/ishGame';
import { STATUS } from '../../../lib/ishWords';
import { Sheet } from '../ui/kit';
import { tint } from '../ui/tint';

/** Cevabın yanındaki küçük düğme. Cevabın kendisi dokunulmaz: yanlış dokunuş puanı değiştiremez. */
export function JudgeButton({ state, answer, onClick }) {
  const open = !state.manual && !state.counts && state.check?.s === STATUS.review;
  return (
    <button type="button" className={`ish-judge-btn${open ? ' is-open' : ''}`} onClick={onClick} aria-label={`${answer}: ${state.counts ? 'sayılıyor' : 'sayılmıyor'}. Kararı değiştir`}>
      <Gavel size={14} aria-hidden />
      {open ? 'Karar ver' : 'Değiştir'}
    </button>
  );
}

/** Hakem penceresi: cevap büyük yazar, iki açık seçenek vardır; seçili olan şu anki karardır. */
export function JudgeSheet({ table, target, onJudge, onClose }) {
  const { id, c } = target;
  const index = table.players.findIndex((p) => p.id === id);
  const answer = table.answers[id]?.[c];
  if (index < 0 || !answer) return null;
  const state = answerState(table, id, c);
  const pick = (counts) => {
    onJudge(id, c, counts);
    onClose();
  };
  return (
    <Sheet title="Bu cevap sayılsın mı?" onClose={onClose}>
      <div className="ish-judge" style={tint(index)}>
        <p className="ish-judge-who">
          <span className="ish-avatar" aria-hidden>
            {seatName(table.players[index], index).slice(0, 1).toLocaleUpperCase('tr-TR')}
          </span>
          {seatName(table.players[index], index)} · {table.categories[c]}
        </p>
        <strong className="ish-judge-word">{answer}</strong>
        {state.check?.r ? <p className="tk-note tk-note--center">{state.check.r}</p> : null}
        <div className="ish-judge-row">
          <button type="button" className="ish-judge-opt is-no" aria-pressed={!state.counts} onClick={() => pick(false)}>
            <X size={22} strokeWidth={3} aria-hidden />
            Sayılmasın
            <small>{state.counts ? '0 puan' : 'şu an böyle'}</small>
          </button>
          <button type="button" className="ish-judge-opt is-yes" aria-pressed={state.counts} onClick={() => pick(true)}>
            <Check size={22} strokeWidth={3} aria-hidden />
            Sayılsın
            <small>{state.counts ? 'şu an böyle' : 'puan alır'}</small>
          </button>
        </div>
      </div>
    </Sheet>
  );
}
