import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { animate, type Easing } from 'framer-motion';
import { BIG_KAZIK, TIMING, flightMs, revealMs } from '../../lib/dostKazigi/config';
import type { LastMove } from '../../lib/dostKazigi/types';
import { CardBack, CardFace } from './PlayingCard';
import { impact } from './effects';
import { play } from './sound';
import css from './DostKazigi.module.css';

type Props = { last: LastMove | null; me: number; root: RefObject<HTMLElement | null>; still: boolean; onDone: () => void };

/**
 * Oynanan kartlar bulundukları yerden hedef yığına uçar. Masa bu sırada hamleden önceki hâlini gösterir;
 * bitince onDone yeni hâle geçirir. last yoksa (arada hamle kaçmışsa) uçuş olmadan geçilir.
 * Rakibin kartı önce elinden kalkar, büyüyerek açılır ve kısa bir an görünür; alınan kartlar onunla birlikte gider.
 */
export default function Flight({ last, me, root, still, onDone }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  const revealed = Boolean(last) && last!.seat !== me && !still;

  useLayoutEffect(() => {
    const table = root.current;
    const box = table?.getBoundingClientRect();
    const target = last && table?.querySelector(`[data-pile="${last.target < 0 ? 'center' : last.target}"]`)?.getBoundingClientRect();
    const flying = Array.from(ref.current?.children ?? []) as HTMLElement[];
    const hidden: HTMLElement[] = [];
    const pre = revealed ? revealMs / 1000 : 0;
    const fly = TIMING.flight / 1000;
    const runs = !last || !table || !box || !target ? [] : flying.map((el, i) => {
      const own = i === flying.length - 1; // son kart elden gelendir
      // Rakibin elindeki kart kapalıdır: masada yoksa elinin son kartından kalkar (uçan kopyanın kendisi sayılmaz)
      const shown = Array.from(table.querySelectorAll<HTMLElement>(`[data-card="${last.cards[i].id}"]`)).find((card) => !ref.current?.contains(card));
      const source = shown ?? table.querySelector<HTMLElement>(`[data-hand="${last.seat}"] > :last-child`);
      const from = source?.getBoundingClientRect() ?? target;
      if (source) {
        source.style.visibility = 'hidden';
        hidden.push(source);
      }
      const size = el.offsetWidth;
      const at = (r: DOMRect) => ({ x: r.left - box.left + (r.width - size) / 2, y: r.top - box.top + (r.height - el.offsetHeight) / 2 });
      const [a, b] = [at(from), at(target)];
      const gap = (i * TIMING.flightGap) / 1000;
      if (still) {
        el.style.transform = `translate(${b.x}px, ${b.y}px)`;
        el.style.opacity = '0';
        return animate(el, { opacity: [0, 1] }, { duration: fly, delay: gap });
      }
      const slam = last.kind !== 'discard';
      const small = from.width / size;
      // Bekleme (önceki kartın sırası, rakibin kartının açılması) ilk karede durarak geçer: kart hiçbir an boşta görünmez
      const wait = gap + (own ? 0 : pre);
      const held = <T,>(frames: T[]) => (wait ? [frames[0], ...frames] : frames);
      const timing = (total: number, stops: number[], ease: Easing[]) => ({ duration: wait + total, times: held(stops.map((t) => (wait + t * total) / (wait + total))), ease: wait ? (['linear', ...ease] as Easing[]) : ease });
      if (own && revealed) {
        // Elinden masaya doğru çıkar, dönerek açılır, bekler, sonra hedefe iner
        const lift = Math.min(0.6, (el.offsetHeight * 0.9) / (Math.hypot(b.x - a.x, b.y - a.y) || 1));
        const show = { x: a.x + (b.x - a.x) * lift, y: a.y + (b.y - a.y) * lift };
        const total = pre + fly;
        return animate(
          el,
          { x: held([a.x, show.x, show.x, b.x]), y: held([a.y, show.y, show.y, b.y]), rotateY: held([180, 0, 0, 0]), rotate: held([0, -6, -6, 0]), scale: held([small, 1.3, 1.3, 1]), transformPerspective: held([700, 700, 700, 700]) },
          timing(total, [0, TIMING.reveal / 1000 / total, pre / total, 1], ['easeOut', 'linear', slam ? 'easeIn' : 'easeOut'])
        );
      }
      const turn = own ? 12 : -14;
      return animate(
        el,
        // Kavis: kart masadan kalkar, tepede büyür, yerine çarparak iner
        { x: held([a.x, a.x + (b.x - a.x) * 0.55, b.x]), y: held([a.y, Math.min(a.y, b.y) + Math.abs(b.y - a.y) * 0.35 - el.offsetHeight * 0.28, b.y]), rotate: held([turn, -turn * 0.6, 0]), scale: held([small, slam ? 1.36 : 1.2, 1]) },
        timing(fly, [0, 0.55, 1], ['easeOut', 'easeIn'])
      );
    });
    const timer = window.setTimeout(() => {
      // Ses: kart yığına inerken tek bir "tak"; büyük kazıkta masaya çarpar
      if (last && runs.length) {
        const big = last.kind !== 'discard' && last.points >= BIG_KAZIK;
        play(big ? 'slam' : 'land');
        if (!still && table && target) impact(table, target, big ? 1 : 0, last.kind === 'discard' ? undefined : '#e4572e');
      }
      done.current();
    }, runs.length ? flightMs(runs.length, revealed) : 0);
    return () => {
      window.clearTimeout(timer);
      runs.forEach((run) => run.stop());
      hidden.forEach((el) => (el.style.visibility = ''));
    };
  }, [last, root, still, revealed]);

  return (
    <div ref={ref} className={css.flight} aria-hidden>
      {last?.cards.map((card, i) => (
        <span key={card.id} className={css.flyer}>
          <CardFace card={card} hidden />
          {revealed && i === last.cards.length - 1 ? <CardBack className={css.back} /> : null}
        </span>
      ))}
    </div>
  );
}
