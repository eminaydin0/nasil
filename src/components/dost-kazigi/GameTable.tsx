import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { BIG_KAZIK, CENTER_SIZE, HAND_SIZE, TIMING, dealMs, landingMs } from '../../lib/dostKazigi/config';
import { centerMatches, getLegalMoves, livePoints, sumPoints } from '../../lib/dostKazigi/engine';
import { atWhom, cardLabel, moveText, toWhom } from '../../lib/dostKazigi/text';
import type { Card, LastMove, Move, View } from '../../lib/dostKazigi/types';
import Flight from './Flight';
import { CardBack, CardFace } from './PlayingCard';
import ScoreSheet from './ScoreSheet';
import { play as playSound } from './sound';
import css from './DostKazigi.module.css';

type Spot = number | 'center';
type Pick = { seq: number; card: string; source?: Spot };
type Target = { label: string; aria: string; onPick: () => void };
const SIDES: Record<number, string[]> = { 2: ['me', 'top'], 3: ['me', 'right', 'top'], 4: ['me', 'right', 'top', 'left'] };

/** Kart kimliğinden sabit, hafif bir dönüş: yığın el yapımı dursun ama her çizimde kıpırdamasın. */
const tilt = ({ rank, suit }: Card) => (((rank * 7 + suit.charCodeAt(0) * 5) % 13) - 6) * 1.6;

type PileProps = { cards: Card[]; spot: Spot; name: string; target?: Target; chosen?: boolean; hit?: LastMove | null; seq?: number; still: boolean };

/** Açık yığın: üstteki kart tam görünür, altından birkaç kartın kenarı çıkar. hit: bu yığına az önce inen kazık. */
function Pile({ cards, spot, name, target, chosen = false, hit = null, seq, still }: PileProps) {
  const shown = cards.slice(-4);
  const Tag = target ? 'button' : 'div';
  return (
    <motion.div
      key={hit ? seq : 'sakin'}
      className={css.pileBox}
      initial={false}
      animate={hit && !still ? (hit.points >= BIG_KAZIK ? { x: [0, -9, 8, -6, 4, 0], y: [0, 5, -2, 2, 0, 0] } : { scale: [1.06, 1] }) : undefined}
      transition={{ duration: TIMING.shake / 1000 }}
    >
      <Tag {...(target ? { type: 'button' as const, onClick: target.onPick, 'aria-label': target.aria } : {})} className={`${css.pile} ${target ? css.target : ''} ${chosen ? css.chosen : ''}`} data-pile={spot}>
        {cards.length ? null : <span className={css.empty}>boş</span>}
        {shown.map((card, i) => {
          const top = i === shown.length - 1;
          return <CardFace key={card.id} card={card} hidden={!top || Boolean(target)} style={top ? undefined : { transform: `rotate(${tilt(card) || 5}deg)` }} />;
        })}
        {target ? <span className={css.tag}>{target.label}</span> : null}
      </Tag>
      {hit ? (
        <motion.b className={css.plus} initial={{ opacity: 0 }} animate={still ? { opacity: [0, 1, 1, 0] } : { opacity: [0, 1, 1, 0], y: [0, -34, -46, -56] }} transition={{ duration: TIMING.banner / 1000 }} aria-hidden>
          +{hit.points}
        </motion.b>
      ) : null}
      <span className="sr-only">{`${name}: ${cards.length} kart`}</span>
    </motion.div>
  );
}

function SeatInfo({ view, seat }: { view: View; seat: number }) {
  const player = view.players[seat];
  return (
    <div className={css.info}>
      <strong className={css.name}>{player.name}</strong>
      <div>
        <span>
          <b>{sumPoints(player.pile)}</b> puan
        </span>
        <span>{player.pile.length} kart</span>
        {view.maxRounds > 1 ? <span>Toplam {livePoints(view.phase, player)}</span> : null}
        {player.away ? <span>yerine bot</span> : null}
      </div>
    </div>
  );
}

type Props = { view: View; busy?: boolean; onPlay: (move: Move) => void; note?: ReactNode; result: ReactNode };

/**
 * Oyun masası; masayı kuran da misafir de bunu kullanır. Her tur için yeniden kurulur (key).
 * busy: hamle yolda, tıklama kapalı. note: bağlantı uyarısı. result: adisyonun altındaki düğmeler.
 */
export default function GameTable({ view: live, busy = false, onPlay, note, result }: Props) {
  const still = Boolean(useReducedMotion());
  const root = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const [first] = useState(live.seq); // açılıştaki hamle yeniden oynatılmaz
  const [landed, setLanded] = useState(live); // masada görünen son hâl; yeni hamle uçuş bitince iner
  const [ready, setReady] = useState(live.last ? live.seq : -1); // bu hamlenin animasyonu bitti, tıklanabilir
  const [picked, setPicked] = useState<Pick | null>(null);

  const flying = live.seq !== landed.seq;
  const view = flying ? landed : live;
  const { players, me, open, center, seq, last, turn, phase } = view;
  const count = players.length;
  const fresh = seq !== first && last !== null;
  const over = phase !== 'playing';
  const dealt = last ? fresh && last.dealt : true;

  // Kartlar yerleşince kilit açılır; tur bittiyse son kazık izlensin diye adisyon biraz bekler
  const wait = over ? TIMING.banner + 300 : last ? landingMs(last, count) : dealMs(CENTER_SIZE + HAND_SIZE * count);
  useEffect(() => {
    if (flying || ready === seq) return undefined;
    const timer = window.setTimeout(() => setReady(seq), wait);
    return () => window.clearTimeout(timer);
  }, [flying, ready, seq, wait]);

  // Dağıtım: kartlar desteden 60 ms arayla gelir
  useLayoutEffect(() => {
    const table = root.current;
    if (!dealt || over || !table) return undefined;
    const deck = table.querySelector('[data-deck]')?.getBoundingClientRect();
    const hands = Array.from({ length: count }, (_, i) => Array.from(table.querySelectorAll<HTMLElement>(`[data-hand="${(turn + i) % count}"] > *`)));
    const order = [
      ...(last ? [] : Array.from(table.querySelectorAll<HTMLElement>('[data-open]'))),
      ...Array.from({ length: HAND_SIZE }, (_, k) => hands.map((cards) => cards[k])).flat().filter(Boolean),
    ];
    const runs = order.map((el, i) => {
      const r = el.getBoundingClientRect();
      const move = still || !deck ? {} : { x: [deck.left + deck.width / 2 - r.left - r.width / 2, 0], y: [deck.top + deck.height / 2 - r.top - r.height / 2, 0] };
      el.style.opacity = '0';
      return animate(el, { opacity: [0, 1], ...move }, { duration: TIMING.flight / 1000, delay: (i * TIMING.dealGap) / 1000, ease: 'easeOut' });
    });
    const sound = window.setTimeout(() => playSound(last ? 'deal' : 'shuffle'), 0);
    return () => {
      window.clearTimeout(sound);
      runs.forEach((run) => run.stop());
      order.forEach((el) => {
        el.style.opacity = '';
        el.style.transform = '';
      });
    };
    // Yalnız dağıtım yapılan hamlede çalışır
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq, dealt]);

  const myTurn = !flying && !busy && !over && turn === me && ready === seq && !players[me].away;
  const legal = myTurn ? getLegalMoves(view) : [];
  const playable = new Set(legal.map((m) => m.cardId));
  const discard = legal[0]?.type === 'discard';
  const pick = myTurn && picked?.seq === seq ? picked : null;
  const options = pick ? legal.filter((m) => m.cardId === pick.card) : [];

  useEffect(() => {
    if (!pick) return undefined;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setPicked(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [pick]);

  const play = (move: Move) => {
    setPicked(null);
    hand.current?.focus({ preventScroll: true });
    onPlay(move);
  };

  // Kartın eşleştiği yerler; tekse kendiliğinden seçilir, oyuncu yalnız kime koyacağını söyler
  const sources = [...new Set(options.flatMap((m): Spot[] => (m.type === 'center' ? ['center'] : m.type === 'pile' ? [m.source] : [])))];
  const source = pick ? pick.source ?? (sources.length === 1 ? sources[0] : undefined) : undefined;
  const spotName = (spot: Spot) => (spot === 'center' ? 'Orta' : spot === me ? 'Kendi önün' : players[spot].name);
  const targets = new Map<Spot, Target>();
  if (pick) {
    for (const move of options) {
      if (move.type === 'discard') {
        targets.set('center', { label: 'Ortaya at', aria: 'Kartı ortaya at', onPick: () => play(move) });
      } else if (source === undefined) {
        const from: Spot = move.type === 'center' ? 'center' : move.source;
        targets.set(from, { label: 'Buradan al', aria: `${spotName(from)}: üstteki eşleşen kartları al`, onPick: () => setPicked({ ...pick, source: from }) });
      } else if ((move.type === 'center' ? 'center' : move.source) === source) {
        const stay = move.type === 'pile' && move.source === move.target;
        const who = players[move.target].name;
        targets.set(move.target, { label: stay ? 'Burada bırak' : 'Buraya koy', aria: stay ? `Kartı ${atWhom(who)} bırak` : `Kartları ${toWhom(who)} koy`, onPick: () => play(move) });
      }
    }
  }

  // Ortadan alınacak kartlar: açık duranlar ve/veya atılan yığının üstü. Yalnız eşleşen yer yanar.
  const rank = pick && !discard ? players[me].hand.find((card) => card.id === pick.card)?.rank : undefined;
  const fromMiddle = rank === undefined || !sources.includes('center') ? [] : centerMatches(view, rank);
  const middleTarget = targets.get('center');
  const pileLit = discard || fromMiddle.some((card) => center.includes(card));
  const firstOpen = open.find((card) => fromMiddle.includes(card));

  const hint = over
    ? 'Tur bitti'
    : busy
      ? 'Kartın gidiyor…'
      : turn !== me
        ? `Sıra ${atWhom(players[turn].name)}`
        : !myTurn
          ? 'Sıra sende'
          : discard
            ? pick
              ? 'Ortaya dokun'
              : 'Eşleşme yok, bir kartı ortaya at'
            : !pick
              ? 'Kart seç'
              : source === undefined
                ? 'Hangisini alacaksın?'
                : 'Kime koyacaksın?';
  const hitFor = (seat: number) => (fresh && last.target === seat && last.kind !== 'discard' ? last : null);
  const kazik = fresh && !flying && last.kind !== 'discard' ? last : null;
  // Mobilde rakipler soldan sağa masadaki yerleriyle dizilir: sol, karşı, sağ
  const rivals = Array.from({ length: count - 1 }, (_, i) => count - 1 - i);

  return (
    <div className={`${css.felt} ${pick ? css.choosing : ''}`} ref={root} data-count={count}>
      {rivals.map((step) => {
        const seat = (me + step) % count;
        return (
          <section key={seat} className={`${css.seat} ${turn === seat && !over ? css.turn : ''}`} data-side={SIDES[count][step]} aria-label={players[seat].name}>
            <SeatInfo view={view} seat={seat} />
            <Pile cards={players[seat].pile} spot={seat} name={players[seat].name} target={targets.get(seat)} chosen={source === seat} hit={hitFor(seat)} seq={seq} still={still} />
            <span className={css.backs} data-hand={seat} role="img" aria-label={`Elinde ${players[seat].handCount} kart`}>
              {Array.from({ length: players[seat].handCount }, (_, i) => (
                <CardBack key={i} className={css.mini} />
              ))}
            </span>
          </section>
        );
      })}

      <section className={css.middle} aria-label="Orta">
        <div className={`${css.openRow} ${css.spread}`}>
          {open.length ? (
            <div className={css.openCards} role="group" aria-label="Ortadaki açık kartlar">
              {open.map((card) => {
                const match = fromMiddle.includes(card);
                const target = match ? middleTarget : undefined;
                const Tag = target ? 'button' : 'span';
                return (
                  <Tag
                    key={card.id}
                    {...(target ? { type: 'button' as const, onClick: target.onPick, 'aria-label': `${cardLabel(card)}: ${target.aria}` } : {})}
                    className={`${css.pile} ${target ? css.target : ''} ${match && source === 'center' ? css.chosen : ''}`}
                    data-open
                  >
                    <CardFace card={card} hidden={Boolean(target)} />
                    {target && card === firstOpen ? <span className={css.tag}>{target.label}</span> : null}
                  </Tag>
                );
              })}
            </div>
          ) : null}
          <div className={css.center}>
            <Pile cards={center} spot="center" name="Orta" target={pileLit ? middleTarget : undefined} chosen={pileLit && source === 'center'} still={still} />
            <span>
              Orta <b>{center.length}</b>
            </span>
          </div>
          <div className={css.deck} data-deck role="img" aria-label={`Destede ${view.deckCount} kart`}>
            {view.deckCount ? <CardBack /> : <span className={css.empty}>bitti</span>}
            <span>
              Deste <b>{view.deckCount}</b>
            </span>
          </div>
        </div>
        <p className={css.news} role="status" aria-live="polite">
          {last && !flying ? moveText(view, last) : ''}
        </p>
      </section>

      <section className={`${css.mine} ${turn === me && !over ? css.turn : ''}`} aria-label="Sen">
        <div className={css.myPile}>
          <Pile cards={players[me].pile} spot={me} name="Sen" target={targets.get(me)} chosen={source === me} hit={hitFor(me)} seq={seq} still={still} />
          <SeatInfo view={view} seat={me} />
        </div>
        <div className={css.handZone}>
          <p className={css.hint} role="status">
            {hint}
            {pick ? (
              <button type="button" onClick={() => setPicked(null)}>
                Vazgeç
              </button>
            ) : null}
          </p>
          <div className={css.hand} data-hand={me} ref={hand} tabIndex={-1} role="group" aria-label="Elin">
            {players[me].hand.map((card, i, all) => {
              const offset = i - (all.length - 1) / 2;
              const on = pick?.card === card.id;
              return (
                <span key={card.id}>
                  <button
                    type="button"
                    className={`${css.handCard} ${on ? css.selected : ''} ${myTurn && !playable.has(card.id) ? css.off : ''}`}
                    style={{ '--fan': offset } as CSSProperties}
                    disabled={!playable.has(card.id)}
                    aria-pressed={on}
                    aria-label={cardLabel(card)}
                    onClick={() => setPicked(on ? null : { seq, card: card.id })}
                  >
                    <CardFace card={card} hidden />
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      </section>
      {note ? <div className={css.note}>{note}</div> : null}

      {flying ? <Flight key={live.seq} last={live.seq === landed.seq + 1 ? live.last : null} me={me} root={root} still={still} onDone={() => setLanded(live)} /> : null}
      {kazik ? (
        <motion.p
          key={seq}
          className={css.banner}
          initial={{ opacity: 0 }}
          animate={still ? { opacity: [0, 1, 1, 0] } : { opacity: [0, 1, 1, 0], scale: [1.35, 1, 1, 1], rotate: [-4, -2, -2, -2] }}
          transition={{ duration: TIMING.banner / 1000, times: [0, 0.12, 0.88, 1] }}
          aria-hidden
        >
          {moveText(view, kazik)}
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
