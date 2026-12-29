import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { TOMBALA_MAX, cardNumbers, completedRows } from '../../../lib/tombala';
import { PRIZES, freshPrizes, missingFor, openPrize, playerName } from '../../../lib/tombalaGame';
import { Confetti } from '../ui/kit';
import { tint } from '../ui/tint';
import { readStored, writeStored } from '../ui/storage';
import { playBeeps, unlockAudio, vibrate } from '../party/useCountdown';
import TombalaCard from './TombalaCard';
import { numberClip, numberWords, prizeClip } from '../../../lib/tombalaVoice';
import { canSpeak, hush, prepareClip, sayClip } from './speech';

// Üç boyutlu küre ayrı pakette; yalnızca oyun ekranı açılınca iner
const Tombala3D = lazy(() => import('../three/Tombala3D'));

/** WebGL yoksa ya da kullanıcı hareket azaltmayı seçtiyse düz top kalır. */
function canUse3d() {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl'));
  } catch {
    return false;
  }
}

const MARKS_KEY = 'kuraline_tombala_isaret_v2';
const BOARD = Array.from({ length: TOMBALA_MAX }, (_, i) => i + 1);

function loadMarks(table) {
  const saved = readStored(MARKS_KEY, null);
  return saved?.key === `${table.room}-${table.game}` && saved.marks ? saved.marks : {};
}

/**
 * Oyun ekranı: top, kartlar, ödüller ve oyuncular tek yerde. Hem masayı kuran hem misafir bunu görür.
 * mine: bu telefonda oynayanların kimlikleri. controls: yalnızca masayı kuranda çekme düğmeleri.
 */
export default function TombalaTable({ table, mine, online, controls, onClaim, onRedeal, voiceDefault, rolling = null, children }) {
  const { drawn, players, manual, prizes } = table;
  const [marks, setMarks] = useState(() => loadMarks(table));
  const [marksGame, setMarksGame] = useState(table.game);
  const [voice, setVoice] = useState(voiceDefault);
  const [solid, setSolid] = useState(canUse3d);
  const announced = useRef(drawn.length);
  const sayNumber = (n) => {
    hush();
    sayClip(numberClip(n), numberWords(n));
  };

  // Yeni oyunda eski işaretler silinir
  if (marksGame !== table.game) {
    setMarksGame(table.game);
    setMarks({});
  }

  const last = drawn[drawn.length - 1] ?? null;
  const fresh = drawn.length ? freshPrizes(table) : [];
  const freshKey = fresh.map((f) => `${f.k}:${f.who.join()}`).join('|');
  const seated = players.map((player, i) => ({ ...player, name: playerName(player, i), color: i }));
  const nameOf = (id) => seated.find((p) => p.id === id)?.name || '?';
  const news = fresh.length ? `${fresh[0].who.map(nameOf).join(' ve ')}: ${PRIZES[fresh[0].k].toLocaleLowerCase('tr-TR')}!` : '';
  const next = openPrize(table);
  const cards = seated.filter((p) => mine.includes(p.id) && p.cards.length);
  const iWon = fresh.some((f) => f.who.some((id) => mine.includes(id)));

  useEffect(() => {
    writeStored(MARKS_KEY, { key: `${table.room}-${table.game}`, marks });
  }, [marks, table.room, table.game]);

  useEffect(() => {
    if (announced.current === drawn.length) return;
    announced.current = drawn.length;
    if (!drawn.length) return;
    if (!voice) return;
    const n = drawn[drawn.length - 1];
    // Küre varken sayı, top yerine oturunca okunur (bkz. onShown); kayıt o arada iner
    if (solid) prepareClip(numberClip(n));
    else sayNumber(n);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnızca yeni sayı çıkınca
  }, [drawn, voice]);

  useEffect(() => {
    if (!freshKey) return;
    vibrate([80, 60, 200]);
    playBeeps([[660, 120], [880, 120], [1320, 320]]);
    // Ödül anonsu sayının ardından gelsin
    if (voice) window.setTimeout(() => sayClip(prizeClip(fresh[0].k), news), solid ? 2600 : 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnızca yeni ödül çıkınca
  }, [freshKey]);

  useEffect(() => hush, []);

  const markedOf = (player, c) => {
    if (!manual) return drawn;
    return (marks[`${player.id}-${c}`] || []).filter((n) => drawn.includes(n));
  };
  const toggle = (player, c, n) => {
    if (!drawn.includes(n)) return;
    const key = `${player.id}-${c}`;
    const list = marks[key] || [];
    setMarks({ ...marks, [key]: list.includes(n) ? list.filter((x) => x !== n) : [...list, n] });
  };
  const canClaim = (player) => {
    const rows = Math.max(...player.cards.map((card, c) => completedRows(card, markedOf(player, c))));
    return [1, 2, 3].some((k) => rows >= k && (!prizes[k] || (prizes[k].at === drawn.length && !prizes[k].who.includes(player.id))));
  };

  return (
    <div className="tk-stack tk-tmb">
      {news && iWon ? <Confetti key={freshKey} /> : null}
      <div className={`tk-tmb-top${solid ? ' tk-tmb-top--solid' : ''}`}>
        {solid ? (
          <div className="tk-drum">
            <Suspense fallback={null}>
              <Tombala3D number={last} mixing={rolling !== null} remaining={TOMBALA_MAX - drawn.length} onShown={(n) => voice && n === last && sayNumber(n)} onFail={() => setSolid(false)} />
            </Suspense>
            <span className="tk-sr" aria-live="polite" aria-atomic="true">
              {rolling !== null ? '' : last ?? 'Torba hazır'}
            </span>
          </div>
        ) : (
          <div className={`tk-ball${rolling ? ' tk-ball--roll' : ''}`} key={rolling ? 'roll' : last}>
            <span aria-live="polite" aria-atomic="true">
              {rolling ?? last ?? '?'}
            </span>
          </div>
        )}
        <div className="tk-tmb-side">
          <div className="tk-tmb-recent" aria-label="Önceki sayılar">
            {drawn.length > 1
              ? drawn
                  .slice(-7, -1)
                  .reverse()
                  .map((n) => (
                    <span key={n} className="tk-ball tk-ball--mini">
                      {n}
                    </span>
                  ))
              : <span className="tk-note">{drawn.length ? 'İlk sayı çıktı' : 'Torba hazır'}</span>}
          </div>
          {controls}
        </div>
      </div>

      <ul className="tk-prizes">
        {[1, 2, 3].map((k) => (
          <li key={k} className={prizes[k] ? 'is-won' : k === next ? 'is-next' : undefined}>
            <span>{PRIZES[k]}</span>
            <strong>{prizes[k] ? prizes[k].who.map(nameOf).join(', ') : k === next ? 'Sırada' : '·'}</strong>
          </li>
        ))}
      </ul>

      {news ? (
        <p className="tk-news" role="status">
          {news}
        </p>
      ) : null}

      {children}

      {cards.length ? (
        <div className={`tk-tmb-cards${cards.length * table.each === 1 ? ' tk-tmb-cards--one' : ''}`}>
          {cards.map((player) => (
            <section key={player.id} style={tint(player.color)} className="tk-stack" aria-label={`${player.name} kartları`}>
              <div className="tk-tmb-hand">
              {player.cards.map((card, c) => (
                <TombalaCard
                  key={cardNumbers(card).join()}
                  card={card}
                  variant="play"
                  label={table.each > 1 ? `${player.name} · ${c + 1}. kart` : player.name}
                  marked={markedOf(player, c)}
                  last={rolling ? null : last}
                  onToggle={manual ? (n) => toggle(player, c, n) : undefined}
                />
              ))}
              </div>
              {manual ? (
                <button
                  type="button"
                  className="tk-btn tk-btn--good"
                  disabled={!canClaim(player)}
                  onClick={() => {
                    unlockAudio();
                    onClaim(player.id);
                  }}
                >
                  {next === 3 ? 'Tombala!' : 'Çinko!'}
                </button>
              ) : null}
              {!drawn.length && table.phase === 'play' ? (
                <button type="button" className="tk-link" onClick={() => onRedeal(player.id)}>
                  Kartı değiştir
                </button>
              ) : null}
            </section>
          ))}
        </div>
      ) : null}

      <div className="tk-split">
        {seated.some((p) => p.cards.length) ? (
          <div>
            <span className="tk-label">Masadakiler</span>
            <ul className="tk-players">
              {seated.map((player) => {
                const left = next ? missingFor(player, drawn, next) : null;
                const away = player.kind === 'remote' && online && !online.includes(player.id);
                return (
                  <li key={player.id} style={{ ...tint(player.color), paddingRight: '0.8rem' }}>
                    <span className="tk-dot" aria-hidden />
                    <span>
                      {player.name}
                      {player.kind === 'bot' ? <small> · bilgisayar</small> : away ? <small> · bağlantısı koptu</small> : null}
                    </span>
                    <small>
                      {!player.cards.length
                        ? 'Sonraki oyunda'
                        : next === null
                          ? ''
                          : left === 0
                            ? `${PRIZES[next]} hazır`
                            : `${next === 3 ? 'Tombalaya' : 'Çinkoya'} ${left} kaldı`}
                    </small>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
        <details className="tk-panel" open={!cards.length}>
          <summary className="tk-title" style={{ cursor: 'pointer' }}>
            Çıkan sayılar: {drawn.length} / {TOMBALA_MAX}
          </summary>
          <div className="tk-board">
            {BOARD.map((n) => (
              <span key={n} className={`${drawn.includes(n) ? 'is-out' : ''}${n === last && !rolling ? ' is-last' : ''}`}>
                {n}
              </span>
            ))}
          </div>
        </details>
      </div>

      {canSpeak() ? (
        <button type="button" className="tk-chip" style={{ justifySelf: 'center' }} onClick={() => setVoice(!voice)} aria-pressed={voice}>
          {voice ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
          {voice ? 'Sayılar sesli okunuyor' : 'Sayıları sesli oku'}
        </button>
      ) : null}
    </div>
  );
}
