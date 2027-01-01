import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { KITTY, TIMING, moveMs } from '../../lib/batak/config';
import { SUITS, callOptions, legalCards, sortHand, teamOf, teamTricks, trickOf } from '../../lib/batak/engine';
import { SUIT_NAMES, atWhom, cardName, moveText } from '../../lib/batak/text';
import type { Card, Move, Suit, View } from '../../lib/batak/types';
import { CardBack, CardFace, SuitMark } from '../dost-kazigi/PlayingCard';
import { BackFan, Lamp, SeatHead, Tick } from '../dost-kazigi/TableParts';
import { dealCards } from '../dost-kazigi/effects';
import { play as playSound } from '../dost-kazigi/sound';
import css from '../dost-kazigi/DostKazigi.module.css';
import Flight, { type PlayMove } from './Flight';
import ScoreSheet from './ScoreSheet';
import own from './Batak.module.css';

const SIDES: Record<number, string[]> = { 3: ['me', 'right', 'top'], 4: ['me', 'right', 'top', 'left'] };
const LEAN: Record<string, number> = { me: 2, right: -7, top: -3, left: 6 };

/** Eli iki sıraya böler; renkler bölünmez, sıralar olabildiğince denk olur. Oynanan kart sıraları kaydırmasın diye turun ilk eline bakılır. */
function splitHand(full: Card[]): Set<string> {
  let top: Card[] = [];
  let run: Card[] = [];
  for (const suit of SUITS) {
    run = [...run, ...full.filter((c) => c.suit === suit)];
    if (Math.abs(run.length - full.length / 2) < Math.abs(top.length - full.length / 2)) top = run;
  }
  // Tek renk elin çoğuysa ortadan bölünür
  if (Math.max(top.length, full.length - top.length) > full.length * 0.7) top = full.slice(0, Math.ceil(full.length / 2));
  return new Set(top.map((c) => c.id));
}

/** Oyuncunun ağzından çıkan son söz */
function Call({ value }: { value: number | null }) {
  return (
    <span className={own.say} data-empty={value === null || undefined}>
      {value === null ? null : (
        <b key={value} data-pass={value === 0 || undefined}>
          {value || 'Pas'}
        </b>
      )}
    </span>
  );
}

/** Alınan eller, sözü ve puanı. Biten elin kartları buraya toplanır. */
function Won({ seat, took, need, trump, total }: { seat: number; took: number; need: number; trump: Suit | null; total: number }) {
  return (
    <div className={own.won}>
      <span className={own.stack} data-won={seat} data-empty={took ? undefined : ''} aria-hidden>
        {Array.from({ length: Math.min(3, took) }, (_, i) => (
          <CardBack key={i} />
        ))}
      </span>
      <div>
        <span className={own.took} data-made={need > 0 && took >= need ? '' : undefined}>
          <Tick value={took} />
          {need ? <>/{need}</> : null} el
          {trump ? (
            <i className={own.chip} data-suit={trump} role="img" aria-label={`ihalenin sahibi, koz ${SUIT_NAMES[trump]}`}>
              <SuitMark suit={trump} />
            </i>
          ) : null}
        </span>
        <span>Puan {total}</span>
      </div>
    </div>
  );
}

type Props = { view: View; talking?: boolean[]; busy?: boolean; onMove: (move: Move) => void; note?: ReactNode; result: ReactNode };

/**
 * Batak masası; masayı kuran da misafir de bunu kullanır. Her dağıtımda yeniden kurulur (key).
 * busy: hamle yolda, tıklama kapalı. note: bağlantı uyarısı. result: adisyonun altındaki düğmeler.
 */
export default function GameTable({ view: live, talking = [], busy = false, onMove, note, result }: Props) {
  const still = Boolean(useReducedMotion());
  const root = useRef<HTMLDivElement>(null);
  const [first] = useState(live.seq); // açılıştaki hamle yeniden oynatılmaz
  const [landed, setLanded] = useState(live); // masada görünen son hâl; oynanan kart uçuş bitince iner
  const [ready, setReady] = useState(live.last ? live.seq : -1); // bu hamlenin animasyonu bitti, tıklanabilir
  const [picks, setPicks] = useState<string[]>([]); // gömülecek kartlar

  const moving = live.seq !== landed.seq;
  const flying = moving && live.last?.kind === 'play';
  const view = flying ? landed : live;
  if (moving && !flying) setLanded(live);
  const { players, totals, me, mode, phase, calls, bid, declarer, trump, taken, played, tricks, turn, seq, last, broken } = view;
  const count = players.length;
  const over = phase === 'roundEnd' || phase === 'matchEnd';
  const talk = phase === 'bid' || phase === 'passed';
  const fresh = seq !== first && last !== null;

  // Animasyon bitince kilit açılır; tur bittiyse son el izlensin diye adisyon biraz bekler
  const wait = over ? TIMING.over : last?.kind === 'play' ? 0 : moveMs(last, mode);
  useEffect(() => {
    if (flying || ready === seq) return undefined;
    const timer = window.setTimeout(() => setReady(seq), wait);
    return () => window.clearTimeout(timer);
  }, [flying, ready, seq, wait]);

  // Dağıtım: kartlar ortadan sırayla gelir. Gömmelide ihaleyi alana yerdeki dört kart da böyle gider
  const gift = fresh && last.kind === 'call' && last.won >= 0 && mode === 'gommeli';
  const dealt = last ? gift : !over;
  useLayoutEffect(() => {
    const table = root.current;
    if (!dealt || !table) return undefined;
    const origin = table.querySelector('[data-deck]')?.getBoundingClientRect();
    const hand = (seat: number) => Array.from(table.querySelectorAll<HTMLElement>(seat === me ? `[data-hand="${seat}"] [data-held]` : `[data-hand="${seat}"] > *`));
    let order: HTMLElement[];
    if (gift) {
      order = declarer === me ? hand(me).filter((el) => taken.some((id) => el.querySelector(`[data-card="${id}"]`))) : hand(declarer).slice(-KITTY);
    } else {
      const hands = players.map((_, i) => hand((turn + i) % count));
      order = hands[0].flatMap((_, k) => hands.map((cards) => cards[k])).filter(Boolean);
    }
    const stop = dealCards(order, origin, { gap: gift ? 110 : TIMING.dealGap, flight: TIMING.flight, still });
    const sound = window.setTimeout(() => playSound(gift ? 'deal' : 'shuffle'), 0);
    return () => {
      window.clearTimeout(sound);
      stop();
    };
    // Yalnız kart dağıtılan hamlede çalışır
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq, dealt]);

  const myTurn = !moving && !busy && !over && phase !== 'passed' && turn === me && ready === seq && !players[me].away;
  const playing = phase === 'playing';
  const trick = trickOf(played, count);
  const { hand } = players[me];
  const legal = new Set(myTurn && playing ? legalCards(hand, trick, trump, broken).map((c) => c.id) : []);
  const burying = myTurn && phase === 'bury';
  const chosen = picks.filter((id) => hand.some((c) => c.id === id));

  const mineId = played.filter((p) => p.seat === me).map((p) => p.card);
  const fullKey = sortHand([...hand, ...mineId]).map((c) => c.id).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- turun ilk eli değişmedikçe sıralar sabit
  const upper = useMemo(() => splitHand(sortHand([...hand, ...mineId])), [fullKey]);
  // Az kart kalınca tek sıra yeter
  const rows = hand.length <= 7 ? [hand] : [hand.filter((c) => upper.has(c.id)), hand.filter((c) => !upper.has(c.id))].filter((row) => row.length);

  const teams = totals.length;
  const paired = mode === 'esli';
  const sums = teamTricks(tricks, teams);
  const needOf = (team: number) => (mode === 'koz' ? calls[team] ?? 0 : declarer >= 0 && teamOf(declarer, teams) === team ? bid : 0);
  const wonOf = (seat: number) => {
    const team = teamOf(seat, teams);
    return <Won seat={seat} took={paired ? sums[team] : tricks[seat]} need={needOf(team)} trump={declarer === seat ? trump : null} total={totals[team]} />;
  };

  const say = (move: Move) => {
    if (move.type !== 'play') playSound('land');
    onMove(move);
  };
  const tap = (card: Card) => {
    if (playing) return say({ type: 'play', cardId: card.id });
    return setPicks(chosen.includes(card.id) ? chosen.filter((id) => id !== card.id) : [...chosen, card.id].slice(-KITTY));
  };

  const name = players[turn].name;
  let hint = '\u00a0';
  if (over) hint = 'Tur bitti';
  else if (busy) hint = 'Hamlen gidiyor…';
  else if (phase === 'passed') hint = 'Herkes pas dedi, kartlar yeniden dağıtılıyor';
  else if (moving || ready !== seq) hint = '\u00a0';
  else if (turn !== me) hint = phase === 'trump' ? `${name} kozu seçiyor` : phase === 'bury' ? `${name} kart gömüyor` : `Sıra ${atWhom(name)}`;
  else if (phase === 'bid') hint = 'Söz sende';
  else if (phase === 'trump') hint = `İhale ${bid} ile sende`;
  else if (phase === 'bury') hint = `Gömeceğin 4 kartı seç: ${chosen.length}/${KITTY}`;
  else hint = trick.length ? 'Sıra sende' : 'Sıra sende, eli sen açıyorsun';
  // Mobilde rakipler soldan sağa masadaki yerleriyle dizilir: sol, karşı, sağ
  const rivals = Array.from({ length: count - 1 }, (_, i) => count - 1 - i);
  const announce = fresh && last.kind === 'trump' && ready !== seq ? last : null;
  const options = callOptions(view);

  return (
    <div className={`${css.felt} ${own.felt}`} ref={root} data-count={count}>
      <Lamp turn={over || phase === 'passed' ? null : turn} />
      {rivals.map((step) => {
        const seat = (me + step) % count;
        const player = players[seat];
        return (
          <section key={seat} className={`${css.seat} ${own.rival} ${turn === seat && !over ? css.turn : ''} ${talking[seat] ? own.talking : ''}`} data-seat={seat} data-side={SIDES[count][step]} aria-label={player.name}>
            <SeatHead name={player.name} bot={player.isBot}>
              {paired ? <span>{teamOf(seat, teams) === teamOf(me, teams) ? 'ortağın' : 'rakip'}</span> : null}
              {player.away ? <span>yerine bot</span> : null}
            </SeatHead>
            <BackFan seat={seat} count={player.handCount} />
            {talk ? <Call value={calls[seat]} /> : wonOf(seat)}
          </section>
        );
      })}

      <section className={`${css.middle} ${own.middle}`} aria-label="Orta">
        {trump && (playing || over) ? (
          <span className={own.emboss} aria-hidden>
            <SuitMark suit={trump} />
          </span>
        ) : null}
        <div className={own.trick} data-calm={!playing && !over ? '' : undefined}>
          {players.map((_, i) => {
            const seat = (me + i) % count;
            const side = SIDES[count][i];
            const at = trick.findIndex((p) => p.seat === seat);
            return (
              <span key={seat} className={own.slot} data-side={side} data-slot={seat} data-lean={LEAN[side]} style={{ zIndex: at + 1 }}>
                {at >= 0 ? <CardFace card={trick[at].card} hidden plain style={{ transform: `rotate(${LEAN[side]}deg)` }} /> : null}
              </span>
            );
          })}
          <span className={own.source} data-deck>
            {view.kittyCount ? Array.from({ length: view.kittyCount }, (_, i) => <CardBack key={i} />) : null}
          </span>
        </div>
        {myTurn && phase === 'bid' ? (
          <div className={own.ask} role="group" aria-label="Kaç el alırsın?">
            {view.kittyCount ? (
              <span className={own.kitty} role="img" aria-label="Yerde 4 kapalı kart">
                {Array.from({ length: view.kittyCount }, (_, i) => (
                  <CardBack key={i} />
                ))}
              </span>
            ) : null}
            <b>{mode === 'koz' ? 'Kaç el alırsın? Koz maça' : bid ? `İhale ${bid} ile ${atWhom(players[declarer].name)}` : paired ? 'Ortağınla kaç el alırsınız?' : 'Kaç el alırsın?'}</b>
            <div className={own.numbers}>
              {options.map((n) => (
                <button key={n} type="button" onClick={() => say({ type: 'call', value: n })}>
                  {n}
                </button>
              ))}
            </div>
            {mode === 'koz' ? null : (
              <button type="button" className={css.secondary} onClick={() => say({ type: 'call', value: 0 })}>
                Pas
              </button>
            )}
          </div>
        ) : null}
        {myTurn && phase === 'trump' ? (
          <div className={own.ask} role="group" aria-label="Koz rengini seç">
            <b>Koz ne olsun?</b>
            <div className={own.suits}>
              {SUITS.map((suit) => (
                <button key={suit} type="button" data-suit={suit} onClick={() => say({ type: 'trump', suit })}>
                  <SuitMark suit={suit} />
                  {SUIT_NAMES[suit]}
                  <small>{hand.filter((c) => c.suit === suit).length} kart</small>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {burying ? (
          <div className={own.ask}>
            <button type="button" className={css.primary} disabled={chosen.length !== KITTY} onClick={() => say({ type: 'bury', cards: chosen })}>
              Bu dördünü göm
            </button>
          </div>
        ) : null}
        <p className={`${css.news} ${own.news}`} role="status" aria-live="polite">
          {last && !flying ? moveText(view, last) : ''}
        </p>
      </section>

      <section className={`${css.mine} ${own.mine} ${turn === me && !over ? css.turn : ''}`} aria-label="Sen" data-seat={me}>
        <div className={css.myPile}>
          <SeatHead name="Sen" bot={false}>
            {paired ? <span>takımın</span> : null}
          </SeatHead>
          {talk ? <Call value={calls[me]} /> : wonOf(me)}
        </div>
        <div className={css.handZone}>
          <p className={css.hint} role="status">
            {hint}
          </p>
          <div className={own.hand} data-hand={me} role="group" aria-label="Elin">
            {rows.map((row, r) => (
              <div key={rows.length - r}>
                {row.map((card, i) => {
                  const open = legal.has(card.id) || burying;
                  return (
                    <motion.span key={card.id} layout={still ? false : 'position'} transition={{ duration: 0.25, ease: 'easeOut' }}>
                      <span data-held>
                        <button
                          type="button"
                          className={own.held}
                          style={{ '--fan': i - (row.length - 1) / 2 } as CSSProperties}
                          disabled={!open}
                          data-dark={myTurn && playing && !open ? '' : undefined}
                          data-up={chosen.includes(card.id) || (taken.includes(card.id) && phase === 'trump') ? '' : undefined}
                          aria-pressed={burying ? chosen.includes(card.id) : undefined}
                          aria-label={cardName(card)}
                          onClick={() => tap(card)}
                        >
                          <CardFace card={card} hidden plain />
                          <span className={css.under} data-back>
                            <CardBack />
                          </span>
                        </button>
                      </span>
                    </motion.span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>
      {note ? <div className={css.note}>{note}</div> : null}

      {flying ? <Flight key={live.seq} last={live.seq === landed.seq + 1 ? (live.last as PlayMove) : null} me={me} root={root} still={still} onDone={() => setLanded(live)} /> : null}
      {announce ? (
        <motion.p className={own.stamp} data-suit={announce.suit} aria-hidden initial={{ opacity: 0 }} animate={still ? { opacity: 1 } : { opacity: [0, 1, 1, 1], scale: [2.4, 0.92, 1.04, 1], rotate: [-16, -4, -7, -6] }} transition={{ duration: 0.4, ease: 'easeOut' }}>
          <SuitMark suit={announce.suit} />
          <span>
            <small>Koz</small>
            {SUIT_NAMES[announce.suit]}
          </span>
        </motion.p>
      ) : null}
      {over && !flying && ready === seq ? (
        <ScoreSheet view={view} still={still}>
          {result}
        </ScoreSheet>
      ) : null}
    </div>
  );
}
