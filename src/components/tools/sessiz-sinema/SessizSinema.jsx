import { useCallback, useState } from 'react';
import { Check, Crown, Eye, EyeOff, MessageCircle, Plus, RefreshCw, Settings2, Timer, X } from 'lucide-react';
import { SS_CATEGORIES, SS_DURATIONS, SS_MAX_TEAMS, SS_MIN_TEAMS, cardKey, pickCard, poolSize, sanitizeState } from '../../../lib/sessizSinema';
import { ConfirmSheet, Segment, Sheet } from '../ui/kit';
import { tint } from '../ui/tint';
import { useStored, useWakeLock } from '../ui/hooks';
import ShareSheet from '../ui/ShareSheet';
import { useCountdown } from '../party/useCountdown';
import TimerRing from '../party/TimerRing';

const LETTERS = ['A', 'B', 'C', 'D'];
const teamName = (team, i) => team.name.trim() || `Takım ${LETTERS[i]}`;

/**
 * Akış: ready (kart kapalı) → peek (anlatıcı bakar) → acting (süre işler) → result → sıradaki takım.
 */
export default function SessizSinema() {
  const [game, setGame] = useStored('kuraline_sessiz_sinema_v1', sanitizeState);
  const [phase, setPhase] = useState('ready');
  const [card, setCard] = useState(null);
  const [showCard, setShowCard] = useState(false);
  const [outcome, setOutcome] = useState(null);
  const [sheet, setSheet] = useState(null);
  useWakeLock(phase === 'acting');

  const { categories, duration, teams, turn, used } = game;
  const current = teamName(teams[turn], turn);
  const left = Math.max(0, poolSize(categories) - used.filter((k) => categories.includes(k.split('::')[0])).length);
  const best = Math.max(...teams.map((t) => t.score));
  const patch = (changes) => setGame((prev) => ({ ...prev, ...(typeof changes === 'function' ? changes(prev) : changes) }));

  const finishTurn = useCallback(
    (result) => {
      setOutcome(result);
      setPhase('result');
      if (result !== 'won') return;
      setGame((prev) => ({ ...prev, teams: prev.teams.map((t, i) => (i === prev.turn ? { ...t, score: t.score + 1 } : t)) }));
    },
    [setGame]
  );
  const timer = useCountdown({ onFinish: () => finishTurn('timeout') });

  const peek = () => {
    // Kartlar bittiyse deste kendiliğinden yeniden karışır
    let pile = used;
    let { card: next } = pickCard({ categories, used: pile });
    if (!next) {
      pile = [];
      next = pickCard({ categories, used: pile }).card;
    }
    setCard(next);
    patch({ used: [...pile, cardKey(next)] });
    setPhase('peek');
  };
  const startActing = () => {
    setShowCard(false);
    setPhase('acting');
    timer.start(duration);
  };
  const end = (result) => {
    timer.stop();
    finishTurn(result);
  };
  const nextTeam = () => {
    patch((prev) => ({ turn: (prev.turn + 1) % prev.teams.length }));
    setCard(null);
    setPhase('ready');
  };

  return (
    <div className="tk-stack">
      <div className="tk-scores" style={{ gridTemplateColumns: `repeat(${teams.length > 2 ? 'auto-fit, minmax(130px, 1fr)' : '2, minmax(0, 1fr)'})` }}>
        {teams.map((team, i) => (
          <div key={i} className={`tk-tile tk-score${i === turn ? ' tk-score--lead' : ''}`} style={tint(i)}>
            <span className="tk-score-name">{teamName(team, i)}</span>
            <span className="tk-score-total">{team.score}</span>
            <span className="tk-score-sub">{i === turn ? 'Sıra onlarda' : best > 0 && team.score === best ? <Crown size={16} aria-label="Önde" /> : ''}</span>
          </div>
        ))}
      </div>

      <div className="tk-narrow tk-stack" style={{ justifyItems: 'center', minHeight: '20rem', alignContent: 'center' }}>
        {phase === 'ready' ? (
          <>
            <p className="tk-title tk-note--center">{current}: anlatacak kişi telefonu alsın, ekranı kimse görmesin.</p>
            <button type="button" className="tk-btn tk-btn--main tk-btn--big tk-btn--block" onClick={peek}>
              <Eye size={20} aria-hidden />
              Kartı gör
            </button>
            <p className="tk-note">{left ? `Destede ${left} kart var` : 'Deste bitti, yeniden karışacak'}</p>
          </>
        ) : null}

        {phase === 'peek' ? (
          <>
            <CardTile card={card} />
            <button type="button" className="tk-btn tk-btn--main tk-btn--big tk-btn--block" onClick={startActing}>
              <Timer size={20} aria-hidden />
              Süreyi başlat
            </button>
            <button type="button" className="tk-btn tk-btn--quiet tk-btn--block" onClick={peek}>
              <RefreshCw size={17} aria-hidden />
              Başka kart
            </button>
          </>
        ) : null}

        {phase === 'acting' ? (
          <>
            <TimerRing left={timer.left} total={timer.total} label={current} size="lg" />
            <button type="button" className="tk-btn tk-btn--good tk-btn--big tk-btn--block" onClick={() => end('won')}>
              <Check size={22} aria-hidden />
              Bildiler!
            </button>
            <div className="tk-row" style={{ width: '100%' }}>
              <button type="button" className="tk-btn tk-btn--quiet tk-grow" onClick={() => setShowCard(!showCard)}>
                {showCard ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
                {showCard ? card.title : 'Kartı bir daha gör'}
              </button>
              <button type="button" className="tk-btn tk-btn--quiet tk-grow" onClick={() => end('lost')}>
                <X size={17} aria-hidden />
                Pas
              </button>
            </div>
          </>
        ) : null}

        {phase === 'result' ? (
          <>
            <p className="tk-news" role="status" style={outcome === 'won' ? undefined : { background: 'var(--tk-raised)', color: 'var(--tk-text)' }}>
              {outcome === 'won' ? `${current} +1 puan` : outcome === 'timeout' ? 'Süre doldu!' : 'Bilemediler'}
            </p>
            <CardTile card={card} />
            <button type="button" className="tk-btn tk-btn--main tk-btn--big tk-btn--block" onClick={nextTeam}>
              Sıradaki: {teamName(teams[(turn + 1) % teams.length], (turn + 1) % teams.length)}
            </button>
          </>
        ) : null}
      </div>

      {phase === 'ready' || phase === 'result' ? (
        <div className="tk-row tk-row--center">
          <button type="button" className="tk-btn tk-btn--quiet" onClick={() => setSheet('settings')}>
            <Settings2 size={17} aria-hidden />
            Takımlar ve kartlar
          </button>
          {best > 0 ? (
            <button type="button" className="tk-btn tk-btn--wa" onClick={() => setSheet('share')}>
              <MessageCircle size={18} aria-hidden />
              Skoru gruba at
            </button>
          ) : null}
        </div>
      ) : null}

      {sheet === 'settings' ? (
        <Sheet
          title="Takımlar ve kartlar"
          onClose={() => setSheet(null)}
          footer={
            <>
              <button type="button" className="tk-btn tk-btn--quiet" onClick={() => setSheet('reset')} disabled={best === 0}>
                Puanları sıfırla
              </button>
              <button type="button" className="tk-btn tk-btn--main" onClick={() => setSheet(null)}>
                Tamam
              </button>
            </>
          }
        >
          <div className="tk-stack tk-stack--lg">
            <div className="tk-stack">
              <span className="tk-label" style={{ margin: 0 }}>
                Takımlar
              </span>
              {teams.map((team, i) => (
                <div key={i} className="tk-name">
                  <span className="tk-dot" style={tint(i)} aria-hidden />
                  <input
                    className="tk-input"
                    value={team.name}
                    maxLength={20}
                    aria-label={`${i + 1}. takım adı`}
                    onChange={(event) => patch({ teams: teams.map((t, n) => (n === i ? { ...t, name: event.target.value } : t)) })}
                  />
                  {teams.length > SS_MIN_TEAMS ? (
                    <button
                      type="button"
                      className="tk-iconbtn tk-iconbtn--bare"
                      aria-label={`${teamName(team, i)} çıkar`}
                      onClick={() => patch({ teams: teams.filter((_, n) => n !== i), turn: turn % (teams.length - 1) })}
                    >
                      <X size={18} aria-hidden />
                    </button>
                  ) : null}
                </div>
              ))}
              {teams.length < SS_MAX_TEAMS ? (
                <button type="button" className="tk-btn tk-btn--quiet" onClick={() => patch({ teams: [...teams, { name: `Takım ${LETTERS[teams.length]}`, score: 0 }] })}>
                  <Plus size={17} aria-hidden />
                  Takım ekle
                </button>
              ) : null}
            </div>
            <div>
              <span className="tk-label">Kartlar nereden gelsin?</span>
              <div className="tk-chips">
                {SS_CATEGORIES.map((name) => {
                  const on = categories.includes(name);
                  return (
                    <button
                      key={name}
                      type="button"
                      className={`tk-chip${on ? ' tk-chip--on' : ''}`}
                      aria-pressed={on}
                      disabled={on && categories.length === 1}
                      onClick={() => patch({ categories: on ? categories.filter((c) => c !== name) : [...categories, name] })}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <span className="tk-label">Tur süresi</span>
              <Segment label="Tur süresi" value={duration} onChange={(next) => patch({ duration: next })} options={SS_DURATIONS.map((n) => ({ value: n, label: `${n} sn` }))} />
            </div>
          </div>
        </Sheet>
      ) : null}
      {sheet === 'reset' ? (
        <ConfirmSheet
          title="Puanları sıfırla"
          text="Takımlar ve çıkan kartlar kalır."
          confirmText="Sıfırla"
          onClose={() => setSheet(null)}
          onConfirm={() => {
            patch({ teams: teams.map((t) => ({ ...t, score: 0 })), turn: 0 });
            setCard(null);
            setPhase('ready');
          }}
        />
      ) : null}
      {sheet === 'share' ? (
        <ShareSheet
          onClose={() => setSheet(null)}
          data={{
            tool: 'Sessiz Sinema',
            path: '/araclar/sessiz-sinema',
            heading: teams.filter((t) => t.score === best).length === 1 ? `${teamName(teams.find((t) => t.score === best), teams.findIndex((t) => t.score === best))} önde` : 'Berabere',
            rows: teams
              .map((team, i) => ({ name: teamName(team, i), value: team.score, lead: team.score === best, color: i }))
              .sort((a, b) => b.value - a.value),
          }}
        />
      ) : null}
    </div>
  );
}

function CardTile({ card }) {
  return (
    <div className="tk-tile tk-result-tile">
      <small>
        {card.category} · {card.words} kelime
      </small>
      <strong>{card.title}</strong>
    </div>
  );
}
