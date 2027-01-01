import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { Eye } from 'lucide-react';
import { CENTER_SIZE, HAND_SIZE, TIMING, dealMs, landingMs } from '../../lib/pisti/config';
import { isPaired, teamOf } from '../../lib/pisti/engine';
import { atWhom, cardName, moveText } from '../../lib/pisti/text';
import type { Card, LastMove, View, ViewTeam } from '../../lib/pisti/types';
import { CardBack, CardFace } from '../dost-kazigi/PlayingCard';
import { BackFan, Deck, Lamp, SeatHead, Tick } from '../dost-kazigi/TableParts';
import { dealCards, impact } from '../dost-kazigi/effects';
import { play as playSound } from '../dost-kazigi/sound';
import css from '../dost-kazigi/DostKazigi.module.css';
import ScoreSheet from './ScoreSheet';
import own from './Pisti.module.css';

const SIDES: Record<number, string[]> = { 2: ['me', 'top'], 3: ['me', 'right', 'top'], 4: ['me', 'right', 'top', 'left'] };

/** Kart kimliğinden sabit, hafif bir dönüş: orta el yapımı dursun ama her çizimde kıpırdamasın. Üstteki kart okunur kalsın diye az döner. */
const lean = ({ rank, suit }: Card, top: boolean) => (((rank * 7 + suit.charCodeAt(0) * 5) % 13) - 6) * (top ? 0.7 : 1.7);

type Stop = { stop: () => void };
type FlightProps = { last: LastMove | null; me: number; teams: number; root: RefObject<HTMLDivElement | null>; still: boolean; onDone: () => void };

/**
 * Oynanan kart elden ortaya uçar; masa bu sırada hamleden önceki hâlini gösterir, bitince onDone yeni hâle geçirir.
 * Kart ortayı aldıysa eşleşme kısa bir an görünür (piştide duyuruyla), sonra yığın alan takımın önüne süpürülür.
 * last yoksa (arada hamle kaçmışsa) uçuş olmadan geçilir.
 */
function Flight({ last, me, teams, root, still, onDone }: FlightProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  const [shout, setShout] = useState(false);
  const revealed = Boolean(last) && last!.seat !== me && !still;

  useLayoutEffect(() => {
    const table = root.current;
    const flyer = ref.current;
    const pile = table?.querySelector<HTMLElement>('[data-pile="center"]');
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    if (!last || !table || !flyer || !pile) {
      later(() => done.current(), 0);
      return () => timers.forEach((timer) => window.clearTimeout(timer));
    }
    const mine = last.seat === me;
    const source = table.querySelector<HTMLElement>(mine ? `[data-hand="${me}"] [data-card="${last.card.id}"]` : `[data-hand="${last.seat}"] > :last-child`);
    const box = table.getBoundingClientRect();
    const to = pile.getBoundingClientRect();
    const from = source?.getBoundingClientRect() ?? to;
    const at = (r: DOMRect) => ({ x: r.left - box.left + (r.width - flyer.offsetWidth) / 2, y: r.top - box.top + (r.height - flyer.offsetHeight) / 2 });
    const [a, b] = [at(from), at(to)];
    const small = from.width / flyer.offsetWidth;
    const rest = lean(last.card, true);
    const shaker = pile.parentElement;
    const runs: Stop[] = [];
    // Yığın ve sarsılan kutu masada kalır: tarayıcının kendi animasyonuyla oynar, iptal edilince hiçbir iz bırakmaz
    const live = (el: HTMLElement, frames: Keyframe[], duration: number, easing = 'ease-out') => {
      const run = el.animate(frames, { duration, easing, fill: 'forwards' });
      runs.push({ stop: () => run.cancel() });
    };
    if (source) source.style.visibility = 'hidden';

    const fly = { duration: TIMING.flight / 1000, ease: 'easeOut' as const };
    if (still) {
      flyer.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${rest}deg)`;
      runs.push(animate(flyer, { opacity: [0, 1] }, fly));
    } else {
      // Rakibin kartı elinden kapalı kalkar, yolda dönerek açılır
      const flip = revealed ? { rotateY: [180, 0, 0], transformPerspective: [700, 700, 700] } : {};
      runs.push(animate(flyer, { x: [a.x, a.x + (b.x - a.x) * 0.55, b.x], y: [a.y, Math.min(a.y, b.y) + Math.abs(b.y - a.y) * 0.35 - flyer.offsetHeight * 0.28, b.y], rotate: [mine ? 10 : -12, mine ? -8 : 9, rest], scale: [small, 1.32, 1], ...flip }, { ...fly, times: [0, 0.55, 1], ease: ['easeOut', 'easeIn'] }));
    }

    // Ortayı alan takım: kart aldıysa oynayanın takımı, el bittiyse ortada kalanları alan
    const taker = last.kind !== 'drop' ? teamOf(last.seat, teams) : last.sweep;
    later(() => {
      playSound('land');
      if (!still) impact(table, to, last.kind === 'pisti' ? 1 : 0, last.kind === 'pisti' ? '#e4572e' : undefined);
      if (taker < 0) return done.current();
      if (last.kind !== 'pisti') return undefined;
      playSound('round');
      setShout(true);
      if (!still && shaker) live(shaker, [[0, 0], [-9, 5], [8, -2], [-6, 2], [4, 0], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), 400);
      return undefined;
    }, TIMING.flight);

    if (taker >= 0) {
      const wait = TIMING.flight + (last.kind === 'pisti' ? TIMING.pisti : last.kind === 'take' ? TIMING.hold : TIMING.lastWait);
      later(() => {
        setShout(false);
        playSound('slam');
        const goal = table.querySelector(`[data-won="${taker}"]`)?.getBoundingClientRect();
        const sweep = { duration: TIMING.sweep / 1000, ease: 'easeIn' as const };
        if (still || !goal) {
          live(pile, [{ opacity: 1 }, { opacity: 0 }], TIMING.sweep);
          runs.push(animate(flyer, { opacity: [1, 0] }, sweep));
          return;
        }
        const dx = goal.left + goal.width / 2 - (to.left + to.width / 2);
        const dy = goal.top + goal.height / 2 - (to.top + to.height / 2);
        // Yığın tek parça değil, kart kart toplanır
        const cards = Array.from(pile.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el.matches('span'));
        const step = Math.min(35, 200 / Math.max(1, cards.length));
        cards.reverse().forEach((el, i) => {
          const start = el.style.transform || 'none';
          const run = el.animate(
            [{ transform: start, opacity: 1 }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 24}px) rotate(${i % 2 ? 14 : -14}deg) scale(0.9)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(0.6)`, opacity: 0.2 }],
            { duration: TIMING.sweep - 200, delay: i * step, easing: 'ease-in-out', fill: 'both' }
          );
          runs.push({ stop: () => run.cancel() });
        });
        runs.push(animate(flyer, { x: [b.x, b.x + dx], y: [b.y, b.y + dy], scale: [1, 0.55], opacity: [1, 1, 0] }, sweep));
      }, wait);
      later(() => done.current(), wait + TIMING.sweep);
    }

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      runs.forEach((run) => run.stop());
      if (source) source.style.visibility = '';
    };
  }, [last, me, teams, root, still, revealed]);

  return (
    <div className={css.flight} aria-hidden>
      {last ? (
        <span ref={ref} className={css.flyer}>
          <CardFace card={last.card} hidden plain />
          {revealed ? <CardBack /> : null}
        </span>
      ) : null}
      {shout && last ? (
        <motion.p
          className={`${css.banner} ${own.shout}`}
          initial={{ opacity: 0 }}
          animate={still ? { opacity: 1 } : { opacity: 1, scale: [2.2, 0.9, 1.04, 1], rotate: [-14, -2, -4, -3] }}
          transition={{ duration: 0.42, ease: 'easeOut' }}
        >
          Pişti!
          <small>{last.points === 20 ? 'Vale piştisi, ' : ''}+{last.points} puan</small>
        </motion.p>
      ) : null}
    </div>
  );
}

/** Takımın topladığı kartlar: kapalı deste, kart ve pişti sayısı, maç puanı. Ortadan alınan kartlar buraya süpürülür. */
function Won({ team, data, label }: { team: number; data: ViewTeam; label: string }) {
  const layers = Math.min(3, Math.ceil(data.cards / 9));
  return (
    <div className={own.won} role="group" aria-label={label}>
      <span className={own.stack} data-won={team} data-empty={data.cards ? undefined : ''}>
        {data.cards ? Array.from({ length: layers }, (_, i) => <CardBack key={i} />) : null}
      </span>
      <div>
        <span>
          <Tick value={data.cards} /> kart
        </span>
        {data.pistis.length ? <span>{data.pistis.length} pişti</span> : null}
        <span>Puan {data.total}</span>
      </div>
    </div>
  );
}

/** Ortayı ilk alanın önünde açılan kapalı kartlar. Rakiplerin ekranına bu kartlar hiç gitmez. */
function Found({ cards, onClose }: { cards: Card[]; onClose: () => void }) {
  return (
    <button type="button" className={own.found} onClick={onClose} aria-label={`Ortadan aldığın kapalı kartlar: ${cards.map(cardName).join(', ')}. Kapat`}>
      <b>Alttaki kapalı kartlar</b>
      <span className={own.foundCards}>
        {cards.map((card, i) => (
          <span key={card.id} style={{ '--i': i } as CSSProperties}>
            <CardFace card={card} hidden plain />
            <span className={css.under}>
              <CardBack />
            </span>
          </span>
        ))}
      </span>
      <small>Yalnız sen görüyorsun</small>
    </button>
  );
}

type Props = { view: View; talking?: boolean[]; busy?: boolean; onPlay: (cardId: string) => void; note?: ReactNode; result: ReactNode };

/**
 * Oyun masası; masayı kuran da misafir de bunu kullanır. Her el için yeniden kurulur (key).
 * busy: hamle yolda, tıklama kapalı. note: bağlantı uyarısı. result: adisyonun altındaki düğmeler.
 */
export default function GameTable({ view: live, talking = [], busy = false, onPlay, note, result }: Props) {
  const still = Boolean(useReducedMotion());
  const root = useRef<HTMLDivElement>(null);
  const [first] = useState(live.seq); // açılıştaki hamle yeniden oynatılmaz
  const [landed, setLanded] = useState(live); // masada görünen son hâl; yeni hamle uçuş bitince iner
  const [ready, setReady] = useState(live.last ? live.seq : -1); // bu hamlenin animasyonu bitti, tıklanabilir

  const [peek, setPeek] = useState<'auto' | 'open' | null>(null); // kapalı kartlar: alınca kendiliğinden açılır, göz düğmesiyle yeniden bakılır
  useEffect(() => {
    if (peek !== 'auto') return undefined;
    const timer = window.setTimeout(() => setPeek(null), 4500);
    return () => window.clearTimeout(timer);
  }, [peek]);

  const flying = live.seq !== landed.seq;
  const view = flying ? landed : live;
  const { players, teams, me, center, hidden, seq, last, turn, phase } = view;
  const count = players.length;
  const fresh = seq !== first && last !== null;
  const over = phase !== 'playing';
  const dealt = last ? fresh && last.dealt : true;

  // Kartlar yerleşince kilit açılır; el bittiyse son hamle izlensin diye adisyon biraz bekler
  const wait = over ? TIMING.over : last ? landingMs(last, count) : dealMs(CENTER_SIZE + HAND_SIZE * count);
  useEffect(() => {
    if (flying || ready === seq) return undefined;
    const timer = window.setTimeout(() => setReady(seq), wait);
    return () => window.clearTimeout(timer);
  }, [flying, ready, seq, wait]);

  // Dağıtım: kartlar desteden sırayla gelir
  useLayoutEffect(() => {
    const table = root.current;
    if (!dealt || over || !table) return undefined;
    const deck = table.querySelector('[data-deck]')?.getBoundingClientRect();
    const hands = Array.from({ length: count }, (_, i) => Array.from(table.querySelectorAll<HTMLElement>(`[data-hand="${(turn + i) % count}"] > *`)));
    const order = [
      ...(last ? [] : Array.from(table.querySelectorAll<HTMLElement>('[data-center]'))),
      ...Array.from({ length: HAND_SIZE }, (_, k) => hands.map((cards) => cards[k])).flat().filter(Boolean),
    ];
    const stop = dealCards(order, deck, { gap: TIMING.dealGap, flight: TIMING.flight, still });
    const sound = window.setTimeout(() => playSound(last ? 'deal' : 'shuffle'), 0);
    return () => {
      window.clearTimeout(sound);
      stop();
    };
    // Yalnız dağıtım yapılan hamlede çalışır
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq, dealt]);

  const myTurn = !flying && !busy && !over && turn === me && ready === seq && !players[me].away;
  const paired = isPaired(view);
  const myTeam = teamOf(me, teams.length);
  const holder = (me + 1) % count; // eşlide rakip takımın topladıkları bu koltuğun önünde durur
  const pile = center.length + hidden;
  const shown = center.slice(-5);
  const hint = flying ? '\u00a0' : over ? 'El bitti' : busy ? 'Kartın gidiyor…' : turn !== me ? `Sıra ${atWhom(players[turn].name)}` : 'Sıra sende, bir kart at';
  // Mobilde rakipler soldan sağa masadaki yerleriyle dizilir: sol, karşı, sağ
  const rivals = Array.from({ length: count - 1 }, (_, i) => count - 1 - i);

  return (
    <div className={`${css.felt} ${own.felt}`} ref={root} data-count={count} data-solo={count > 2 && !paired ? '' : undefined}>
      <Lamp turn={over ? null : turn} />
      {rivals.map((step) => {
        const seat = (me + step) % count;
        const player = players[seat];
        return (
          <section key={seat} className={`${css.seat} ${own.rival} ${turn === seat && !over ? css.turn : ''} ${talking[seat] ? own.talking : ''}`} data-seat={seat} data-side={SIDES[count][step]} aria-label={player.name}>
            <SeatHead name={player.name} bot={player.isBot}>
              {paired ? <span>{teamOf(seat, teams.length) === myTeam ? 'ortağın' : 'rakip'}</span> : null}
              {player.away ? <span>yerine bot</span> : null}
            </SeatHead>
            <BackFan seat={seat} count={player.handCount} />
            {!paired || seat === holder ? <Won team={teamOf(seat, teams.length)} data={teams[teamOf(seat, teams.length)]} label={paired ? 'Rakiplerin topladıkları' : `${player.name}: topladıkları`} /> : null}
          </section>
        );
      })}

      <section className={css.middle} aria-label="Orta">
        <div className={css.openRow}>
          <div className={css.center} data-center>
            <div className={own.shake}>
              <div className={`${css.pile} ${own.heap}`} data-pile="center">
                {pile ? null : <span className={css.empty} />}
                {Array.from({ length: hidden }, (_, i) => (
                  <CardBack key={`kapali-${i}`} />
                ))}
                {shown.map((card, i) => (
                  <CardFace key={card.id} card={card} hidden plain style={{ transform: `rotate(${lean(card, i === shown.length - 1)}deg)` }} />
                ))}
              </div>
            </div>
            <span>
              Orta <b>{pile}</b>
            </span>
            <span className="sr-only">{center.length ? `Üstte ${cardName(center[center.length - 1])}` : 'Orta boş'}</span>
          </div>
          <Deck count={view.deckCount} />
        </div>
        <p className={css.news} role="status" aria-live="polite">
          {last && !flying ? moveText(view, last) : ''}
        </p>
      </section>

      <section className={`${css.mine} ${turn === me && !over ? css.turn : ''}`} aria-label="Sen" data-seat={me}>
        <div className={css.myPile}>
          <SeatHead name="Sen" bot={false}>
            {paired ? <span>takımın</span> : null}
          </SeatHead>
          <Won team={myTeam} data={teams[myTeam]} label={paired ? 'Sizin topladıklarınız' : 'Senin topladıkların'} />
          {view.found?.length ? (
            <button type="button" className={`${css.icon} ${own.eye}`} aria-pressed={Boolean(peek)} aria-label="Ortadan aldığın kapalı kartlara bak" title="Aldığın kapalı kartlar" onClick={() => setPeek(peek ? null : 'open')}>
              <Eye size={20} aria-hidden />
            </button>
          ) : null}
        </div>
        {peek && !over && view.found?.length ? <Found cards={view.found} onClose={() => setPeek(null)} /> : null}
        <div className={css.handZone}>
          <p className={css.hint} role="status">
            {hint}
          </p>
          <div className={css.hand} data-hand={me} role="group" aria-label="Elin">
            {players[me].hand.map((card, i, all) => (
              <span key={card.id}>
                <motion.div layout={still ? false : 'position'} transition={{ duration: 0.3, ease: 'easeOut' }}>
                <button type="button" className={`${css.handCard} ${own.tap}`} style={{ '--fan': i - (all.length - 1) / 2 } as CSSProperties} disabled={!myTurn} aria-label={cardName(card)} onClick={() => onPlay(card.id)}>
                  <CardFace card={card} hidden plain />
                  <span className={css.under} data-back>
                    <CardBack />
                  </span>
                </button>
                </motion.div>
              </span>
            ))}
          </div>
        </div>
      </section>
      {note ? <div className={css.note}>{note}</div> : null}

      {flying ? <Flight key={live.seq} last={live.seq === landed.seq + 1 ? live.last : null} me={me} teams={teams.length} root={root} still={still} onDone={() => {
            setLanded(live);
            if (live.last?.found && live.last.seat === me) setPeek('auto');
          }} /> : null}
      {over && !flying && ready === seq ? (
        <ScoreSheet view={view} still={still}>
          {result}
        </ScoreSheet>
      ) : null}
    </div>
  );
}
