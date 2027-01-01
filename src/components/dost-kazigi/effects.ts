/**
 * Kartın masaya vuruş anı. Parçalar masaya eklenir, kendi animasyonu bitince silinir; React çizimine karışmaz.
 */
const SUITS = ['♠', '♥', '♣', '♦'];

function spawn(table: HTMLElement, style: Partial<CSSStyleDeclaration>, frames: Keyframe[], duration: number, easing = 'ease-out', text = '') {
  const el = document.createElement('span');
  el.setAttribute('aria-hidden', 'true');
  el.textContent = text;
  Object.assign(el.style, { position: 'absolute', zIndex: '7', pointerEvents: 'none', ...style });
  table.append(el);
  const end = () => el.remove();
  el.animate(frames, { duration, easing, fill: 'both' }).finished.then(end, end);
}

/** power 0: kart kondu, hafif halka. 1: kazık ya da pişti; masa sarsılır, işaretler saçılır. */
export function impact(table: HTMLElement, target: DOMRect, power: 0 | 1, color = 'rgba(243, 233, 214, 0.55)') {
  const box = table.getBoundingClientRect();
  const x = target.left + target.width / 2 - box.left;
  const y = target.top + target.height / 2 - box.top;
  const [w, h] = [target.width, target.height];
  const ring = (grow: number, width: number, duration: number) =>
    spawn(
      table,
      { left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px`, borderRadius: '10px', border: `${width}px solid ${color}`, boxSizing: 'border-box' },
      [{ transform: 'scale(1)', opacity: 0.9 }, { transform: `scale(${grow})`, opacity: 0 }],
      duration
    );
  ring(power ? 1.9 : 1.35, power ? 5 : 2, power ? 520 : 340);
  if (!power) return;
  ring(2.7, 2, 760);
  for (let i = 0; i < 14; i += 1) {
    const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
    const reach = w * (1.3 + Math.random() * 1.3);
    const [dx, dy, spin] = [Math.cos(angle) * reach, Math.sin(angle) * reach, (Math.random() - 0.5) * 420];
    spawn(
      table,
      { left: `${x - 10}px`, top: `${y - 14}px`, width: '20px', fontSize: `${15 + Math.random() * 13}px`, lineHeight: '28px', textAlign: 'center', color: i % 2 ? '#ff8a66' : '#f6eedc' },
      [
        { transform: 'translate(0, 0) scale(0.4)', opacity: 1 },
        { transform: `translate(${dx * 0.8}px, ${dy * 0.8 - 18}px) rotate(${spin * 0.7}deg) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy + 46}px) rotate(${spin}deg) scale(0.8)`, opacity: 0 },
      ],
      780 + Math.random() * 260,
      'cubic-bezier(0.15, 0.7, 0.4, 1)',
      `${SUITS[i % 4]}\uFE0E`
    );
  }
  table.animate(
    [[0, 0, 0], [-7, 5, -0.35], [6, -4, 0.3], [-4, 3, -0.2], [2, -1, 0.1], [0, 0, 0]].map(([dx, dy, r]) => ({ transform: `translate(${dx}px, ${dy}px) rotate(${r}deg)` })),
    { duration: 380, easing: 'ease-out' }
  );
}

type Run = { stop: () => void };

/** Dağıtım: kartlar desteden dönerek çıkar, kavisle yerine gider; kendi kartların yolda açılır. */
export function dealCards(order: HTMLElement[], deck: DOMRect | undefined, { gap, flight, still }: { gap: number; flight: number; still: boolean }): () => void {
  const runs: Run[] = order.map((el, i) => {
    const r = el.getBoundingClientRect();
    const timing = { duration: flight, delay: i * gap, fill: 'backwards' as const };
    if (still || !deck) {
      const run = el.animate([{ opacity: 0 }, { opacity: 1 }], timing);
      return { stop: () => run.cancel() };
    }
    const dx = deck.left + deck.width / 2 - r.left - r.width / 2;
    const dy = deck.top + deck.height / 2 - r.top - r.height / 2;
    const size = Math.min(1.6, deck.width / Math.max(1, r.width));
    const flip = el.querySelector('[data-back]') ? 180 : 0;
    const at = (k: number, lift: number, turn: number, scale: number, y: number) => `perspective(900px) translate(${dx * k}px, ${dy * k - lift}px) rotate(${turn}deg) rotateY(${y}deg) scale(${scale})`;
    const run = el.animate(
      [
        { transform: at(1, 0, -50, size, flip), opacity: 0 },
        { transform: at(0.97, 4, -46, size, flip), opacity: 1, offset: 0.04 },
        { transform: at(0.35, 26, -12, (size + 1.15) / 2, flip), offset: 0.55, easing: 'ease-out' },
        { transform: at(0, 0, 0, 1, 0), opacity: 1 },
      ],
      { ...timing, easing: 'ease-in-out' }
    );
    return { stop: () => run.cancel() };
  });
  return () => runs.forEach((run) => run.stop());
}
