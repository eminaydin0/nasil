import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { animate } from 'framer-motion';
import { TIMING } from '../../lib/batak/config';
import type { LastMove } from '../../lib/batak/types';
import { CardBack, CardFace } from '../dost-kazigi/PlayingCard';
import { impact } from '../dost-kazigi/effects';
import { play as playSound } from '../dost-kazigi/sound';
import css from '../dost-kazigi/DostKazigi.module.css';
import own from './Batak.module.css';

export type PlayMove = Extract<LastMove, { kind: 'play' }>;
type Stop = { stop: () => void };
type Props = { last: PlayMove | null; me: number; root: RefObject<HTMLDivElement | null>; still: boolean; onDone: () => void };

/**
 * Oynanan kart elden, oyuncunun ortadaki yerine uçar. Masa bu sırada hamleden önceki hâlini gösterir, bitince onDone yeni hâle geçirir.
 * El tamamlandıysa alan kart öne çıkar, dört kart birden alanın önüne toplanır. last yoksa (arada hamle kaçtıysa) uçuş olmadan geçilir.
 */
export default function Flight({ last, me, root, still, onDone }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  const revealed = last !== null && last.seat !== me && !still;

  useLayoutEffect(() => {
    const table = root.current;
    const flyer = ref.current;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    const slot = last && table?.querySelector<HTMLElement>(`[data-slot="${last.seat}"]`);
    if (!last || !table || !flyer || !slot) {
      later(() => done.current(), 0);
      return () => timers.forEach((timer) => window.clearTimeout(timer));
    }
    const mine = last.seat === me;
    const source = table.querySelector<HTMLElement>(mine ? `[data-hand="${me}"] button:has([data-card="${last.card.id}"])` : `[data-hand="${last.seat}"] > :last-child`);
    const box = table.getBoundingClientRect();
    const to = slot.getBoundingClientRect();
    const from = source?.getBoundingClientRect() ?? to;
    const at = (r: DOMRect) => ({ x: r.left - box.left + (r.width - flyer.offsetWidth) / 2, y: r.top - box.top + (r.height - flyer.offsetHeight) / 2 });
    const [a, b] = [at(from), at(to)];
    const small = from.width / flyer.offsetWidth;
    const rest = Number(slot.dataset.lean);
    const runs: Stop[] = [];
    if (source) source.style.visibility = 'hidden';

    const fly = { duration: TIMING.flight / 1000 };
    if (still) {
      flyer.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${rest}deg)`;
      runs.push(animate(flyer, { opacity: [0, 1] }, fly));
    } else {
      // Rakibin kartı elinden kapalı kalkar, yolda dönerek açılır
      const flip = revealed ? { rotateY: [180, 0, 0], transformPerspective: [700, 700, 700] } : {};
      runs.push(animate(flyer, { x: [a.x, a.x + (b.x - a.x) * 0.55, b.x], y: [a.y, a.y + (b.y - a.y) * 0.55 - flyer.offsetHeight * 0.2, b.y], rotate: [mine ? 8 : -10, rest * 2, rest], scale: [small, last.broke ? 1.5 : 1.25, 1], ...flip }, { ...fly, times: [0, 0.55, 1], ease: ['easeOut', 'easeIn'] }));
    }
    later(() => {
      playSound(last.broke ? 'slam' : 'land');
      if (!still) impact(table, to, last.broke ? 1 : 0);
      if (last.winner < 0) done.current();
    }, TIMING.flight);

    if (last.winner >= 0) {
      const cards = [...Array.from(table.querySelectorAll<HTMLElement>('[data-slot] > *')), flyer];
      const winner = last.winner === last.seat ? flyer : table.querySelector<HTMLElement>(`[data-slot="${last.winner}"] > *`);
      // Tarayıcının kendi animasyonu: iptal edilince kartta iz bırakmaz
      const live = (el: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) => {
        const run = el.animate(frames, { fill: 'forwards', ...options });
        runs.push({ stop: () => run.cancel() });
      };
      later(() => {
        if (!winner) return;
        winner.style.zIndex = '3';
        runs.push({ stop: () => (winner.style.zIndex = '') });
        if (!still) live(winner, [{ scale: 1 }, { scale: 1.18 }, { scale: 1.12 }], { duration: 260, easing: 'ease-out' });
        cards.forEach((el) => el !== winner && live(el, [{ filter: 'brightness(1)' }, { filter: 'brightness(0.62)' }], { duration: 200 }));
      }, TIMING.flight + 90);
      const wait = TIMING.flight + TIMING.hold;
      later(() => {
        playSound('slam');
        const goal = table.querySelector(`[data-won="${last.winner}"]`)?.getBoundingClientRect();
        cards.forEach((el, i) => {
          const r = el.getBoundingClientRect();
          const frames = still || !goal ? [{ opacity: 1 }, { opacity: 0 }] : [{ translate: '0 0', opacity: 1 }, { translate: `${goal.left + goal.width / 2 - r.left - r.width / 2}px ${goal.top + goal.height / 2 - r.top - r.height / 2}px`, scale: 0.5, opacity: 0.3 }];
          live(el, frames, { duration: TIMING.sweep - 90, delay: i * 30, easing: 'cubic-bezier(0.5, 0, 0.8, 0.5)' });
        });
      }, wait);
      later(() => done.current(), wait + TIMING.sweep);
    }
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      runs.forEach((run) => run.stop());
      if (source) source.style.visibility = '';
    };
  }, [last, me, root, still, revealed]);

  return (
    <div className={css.flight} aria-hidden>
      {last ? (
        <span ref={ref} className={`${css.flyer} ${own.big}`}>
          <CardFace card={last.card} hidden plain />
          {revealed ? <CardBack /> : null}
        </span>
      ) : null}
    </div>
  );
}
