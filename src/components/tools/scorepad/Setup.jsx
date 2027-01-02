import { VARIANTS } from '../../../lib/scorepad';
import { Segment } from '../ui/kit';
import Rack from './Rack';
import { NameLines, Rules } from './Slip';
import css from './Yazboz.module.css';

/** Boş yazboz: adlar doğrudan kâğıda yazılır. */
export default function Setup({ variant, pad, onChange, onStart }) {
  const spec = VARIANTS[variant];
  const set = (patch) => onChange({ ...pad, ...patch });
  return (
    <form
      className={css.setup}
      onSubmit={(event) => {
        event.preventDefault();
        onStart();
      }}
    >
      <Rack variant={variant} />
      <div className={`${css.paper} ${css.slip}`}>
        {spec.teams ? (
          <div className={css.row}>
            <span>Nasıl?</span>
            <Segment
              label="Oyun türü"
              value={pad.teams}
              onChange={(teams) => set({ teams, names: teams ? ['', ''] : ['', '', '', ''] })}
              options={[
                { value: false, label: 'Tekli' },
                { value: true, label: 'Eşli, 2 takım' },
              ]}
            />
          </div>
        ) : null}
        <NameLines names={pad.names} min={spec.counts[0]} max={pad.teams ? 2 : spec.counts[1]} noun={pad.teams ? 'Takım' : 'Oyuncu'} onChange={(names) => set({ names })} />
        <Rules variant={variant} pad={pad} onChange={set} />
      </div>
      <button type="submit" className="tk-btn tk-btn--main tk-btn--big tk-btn--block" disabled={Boolean(spec.start) && !pad.start}>
        Yazmaya başla
      </button>
    </form>
  );
}
