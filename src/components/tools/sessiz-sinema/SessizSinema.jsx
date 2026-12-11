import { useCallback, useEffect, useState } from 'react';
import { Check, Eye, EyeOff, Plus, RefreshCw, RotateCcw, Timer, Trash2, Trophy, X } from 'lucide-react';
import { tool } from '../toolStyles';
import {
  SS_CATEGORIES,
  SS_DURATIONS,
  SS_MAX_TEAMS,
  SS_MIN_TEAMS,
  cardKey,
  pickCard,
  poolSize,
  sanitizeState,
} from '../../../lib/sessizSinema';
import { readStored, writeStored } from '../tombala/storage';
import { useCountdown } from '../party/useCountdown';
import TimerRing from '../party/TimerRing';

const STORAGE_KEY = 'kuraline_sessiz_sinema_v1';
const TEAM_LETTERS = ['A', 'B', 'C', 'D'];

/**
 * Akış: ready (kart kapalı) → peek (anlatıcı bakar) → acting (süre işler) → result → sıradaki takım.
 */
export default function SessizSinema() {
  const [game, setGame] = useState(() => sanitizeState(readStored(STORAGE_KEY, null)));
  const [phase, setPhase] = useState('ready');
  const [card, setCard] = useState(null);
  const [showCard, setShowCard] = useState(false);
  const [outcome, setOutcome] = useState(null);
  const [exhausted, setExhausted] = useState(false);

  const { categories, duration, teams, turn, used } = game;
  const team = teams[turn] || teams[0];
  const left = poolSize(categories) - used.filter((k) => categories.includes(k.split('::')[0])).length;

  useEffect(() => {
    writeStored(STORAGE_KEY, game);
  }, [game]);

  const patch = (changes) => setGame((prev) => ({ ...prev, ...(typeof changes === 'function' ? changes(prev) : changes) }));

  const finishTurn = useCallback((result) => {
    setOutcome(result);
    setPhase('result');
    setShowCard(true);
    if (result === 'won') {
      setGame((prev) => ({
        ...prev,
        teams: prev.teams.map((t, i) => (i === prev.turn ? { ...t, score: t.score + 1 } : t)),
      }));
    }
  }, []);

  const timer = useCountdown({ onFinish: () => finishTurn('timeout') });

  const drawCard = () => {
    const { card: next, exhausted: empty } = pickCard({ categories, used });
    if (empty) {
      setExhausted(true);
      return false;
    }
    setExhausted(false);
    setCard(next);
    patch((prev) => ({ used: [...prev.used, cardKey(next)] }));
    return true;
  };

  const peek = () => {
    if (drawCard()) {
      setShowCard(true);
      setPhase('peek');
    }
  };

  const startActing = () => {
    setShowCard(false);
    setPhase('acting');
    timer.start(duration);
  };

  const guessed = () => {
    timer.stop();
    finishTurn('won');
  };

  const giveUp = () => {
    timer.stop();
    finishTurn('lost');
  };

  const nextTeam = () => {
    patch((prev) => ({ turn: (prev.turn + 1) % prev.teams.length }));
    setCard(null);
    setOutcome(null);
    setShowCard(false);
    setPhase('ready');
    timer.reset();
  };

  const resetCards = () => {
    patch({ used: [] });
    setExhausted(false);
  };

  const resetScores = () => {
    if (!window.confirm('Puanlar sıfırlansın mı? Takımlar ve çıkan kartlar kalır.')) return;
    timer.reset();
    patch((prev) => ({ teams: prev.teams.map((t) => ({ ...t, score: 0 })), turn: 0 }));
    setCard(null);
    setOutcome(null);
    setPhase('ready');
  };

  const toggleCategory = (c) => {
    patch((prev) => {
      const on = prev.categories.includes(c);
      if (on && prev.categories.length === 1) return {};
      return { categories: on ? prev.categories.filter((x) => x !== c) : [...prev.categories, c] };
    });
    setExhausted(false);
  };

  const renameTeam = (index, name) => {
    patch((prev) => ({ teams: prev.teams.map((t, i) => (i === index ? { ...t, name: name.slice(0, 20) } : t)) }));
  };

  const addTeam = () => {
    patch((prev) =>
      prev.teams.length >= SS_MAX_TEAMS
        ? {}
        : { teams: [...prev.teams, { name: `Takım ${TEAM_LETTERS[prev.teams.length]}`, score: 0 }] }
    );
  };

  const removeTeam = (index) => {
    patch((prev) => {
      if (prev.teams.length <= SS_MIN_TEAMS) return {};
      const teamsLeft = prev.teams.filter((_, i) => i !== index);
      return { teams: teamsLeft, turn: prev.turn % teamsLeft.length };
    });
  };

  const best = Math.max(...teams.map((t) => t.score));
  const midTurn = phase === 'peek' || phase === 'acting';

  return (
    <div className="tombala-app">
      <div className="ss-scoreboard" aria-label="Skor">
        {teams.map((t, i) => (
          <div
            key={i}
            className={`ss-team${i === turn ? ' ss-team--turn' : ''}${best > 0 && t.score === best ? ' ss-team--lead' : ''}`}
          >
            <span className="ss-team-name">{t.name || `Takım ${TEAM_LETTERS[i]}`}</span>
            <span className="ss-team-score">{t.score}</span>
            {i === turn ? <span className="ss-team-tag">Sıra</span> : null}
          </div>
        ))}
      </div>

      <div className="ss-stage">
        {phase === 'ready' ? (
          <div className="ss-panel">
            <p className="ss-turn">
              Sıra <strong>{team.name}</strong> takımında
            </p>
            <p className="ss-instructions">
              Anlatıcı telefonu alsın, ekranı kimse görmesin. Kartı gör, ne olduğunu ezberle, sonra süreyi başlat.
            </p>
            {exhausted ? (
              <div className="ss-warning">
                Seçili kategorilerde kart kalmadı.{' '}
                <button type="button" className="ish-link" onClick={resetCards}>
                  Kartları karıştır
                </button>{' '}
                ya da yeni kategori aç.
              </div>
            ) : null}
            <button type="button" className={`${tool.primaryBtn} ss-main-btn`} onClick={peek}>
              <Eye size={18} aria-hidden />
              Kartı gör (yalnız anlatıcı)
            </button>
            <p className="tombala-hint">Bu kategorilerde {Math.max(0, left)} kart kaldı.</p>
          </div>
        ) : null}

        {phase === 'peek' && card ? (
          <div className="ss-panel">
            <div className="ss-card">
              <span className="ss-card-category">{card.category}</span>
              <span className="ss-card-title">{card.title}</span>
              <span className="ss-card-words">
                {card.words} kelime · parmakla göster
              </span>
            </div>
            <div className="ss-row">
              <button type="button" className={tool.secondaryBtn} onClick={peek}>
                <RefreshCw size={16} aria-hidden />
                Başka kart
              </button>
              <button type="button" className={tool.primaryBtn} onClick={startActing}>
                <Timer size={18} aria-hidden />
                Süreyi başlat
              </button>
            </div>
            <p className="tombala-hint">Süre başlayınca kart ekrandan saklanır.</p>
          </div>
        ) : null}

        {phase === 'acting' && card ? (
          <div className="ss-panel">
            <TimerRing left={timer.left} total={timer.total} label={team.name} size="lg" />
            <button type="button" className="ss-reveal" onClick={() => setShowCard((v) => !v)}>
              {showCard ? <EyeOff size={14} aria-hidden /> : <Eye size={14} aria-hidden />}
              {showCard ? `${card.title} (gizle)` : 'Anlatıcı kartı tekrar görsün'}
            </button>
            <div className="ss-row">
              <button type="button" className="ss-btn-won" onClick={guessed}>
                <Check size={20} aria-hidden />
                Bildiler!
              </button>
              <button type="button" className="ss-btn-lost" onClick={giveUp}>
                <X size={20} aria-hidden />
                Pas / bilemediler
              </button>
            </div>
          </div>
        ) : null}

        {phase === 'result' && card ? (
          <div className="ss-panel">
            <p className={`ss-result ss-result--${outcome}`} role="status">
              {outcome === 'won' ? `+1 puan ${team.name}!` : outcome === 'timeout' ? 'Süre doldu!' : 'Bilemediler.'}
            </p>
            <div className="ss-card ss-card--reveal">
              <span className="ss-card-category">{card.category}</span>
              <span className="ss-card-title">{card.title}</span>
            </div>
            <button type="button" className={`${tool.primaryBtn} ss-main-btn`} onClick={nextTeam}>
              Sıradaki: {teams[(turn + 1) % teams.length].name}
            </button>
          </div>
        ) : null}
      </div>

      <div className="ss-settings">
        <section>
          <p className={tool.label}>Kategoriler</p>
          <div className="ish-chip-row">
            {SS_CATEGORIES.map((c) => {
              const on = categories.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  className={`ish-chip${on ? ' ish-chip--on' : ''}`}
                  aria-pressed={on}
                  onClick={() => toggleCategory(c)}
                  disabled={midTurn}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <p className={tool.label}>Tur süresi</p>
          <div className="ish-segment">
            {SS_DURATIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                className={`ish-segment-btn${duration === sec ? ' ish-segment-btn--on' : ''}`}
                aria-pressed={duration === sec}
                onClick={() => patch({ duration: sec })}
                disabled={midTurn}
              >
                {sec < 120 ? `${sec} sn` : `${sec / 60} dk`}
              </button>
            ))}
          </div>
        </section>

        <section>
          <p className={tool.label}>Takımlar</p>
          <div className="ss-team-edit">
            {teams.map((t, i) => (
              <div key={i} className="ss-team-edit-row">
                <input
                  value={t.name}
                  onChange={(e) => renameTeam(i, e.target.value)}
                  className={tool.input}
                  aria-label={`${i + 1}. takım adı`}
                />
                {teams.length > SS_MIN_TEAMS ? (
                  <button type="button" onClick={() => removeTeam(i)} aria-label={`${t.name} takımını çıkar`} disabled={midTurn}>
                    <Trash2 size={15} aria-hidden />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          <div className="ss-row ss-row--start">
            <button type="button" className={tool.secondaryBtn} onClick={addTeam} disabled={teams.length >= SS_MAX_TEAMS || midTurn}>
              <Plus size={16} aria-hidden />
              Takım ekle
            </button>
            <button type="button" className={tool.secondaryBtn} onClick={resetScores}>
              <RotateCcw size={16} aria-hidden />
              Puanları sıfırla
            </button>
          </div>
          {best > 0 ? (
            <p className="tombala-hint ish-hint-left">
              <Trophy size={12} aria-hidden /> Bilinen her kart 1 puan. Önde: {teams.filter((t) => t.score === best).map((t) => t.name).join(', ')}
            </p>
          ) : null}
        </section>
      </div>
    </div>
  );
}
