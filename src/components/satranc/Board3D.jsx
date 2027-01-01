import { useEffect, useRef } from 'react';
import { createScene } from './three/scene';
import { play } from './sound';

/** Alınan taşlar, kendi renklerine göre */
function capturedFrom(history) {
  const out = { w: [], b: [] };
  for (const m of history) if (m.captured) out[m.color === 'w' ? 'b' : 'w'].push(m.captured);
  return out;
}

/**
 * Üç boyutlu tahta. Sahneyi kurar, oynanan hamleleri sırayla canlandırır.
 * chess: güncel konum. moves/match: hangi hamlenin yeni olduğunu anlamak için.
 * live: oyun başladı (taşlar iner); değilse menünün arkasında yavaşça döner.
 */
export default function Board3D({ chess, moves, match, live, side, view, inset, themeId, still, marks, selected, loser, handlers, onFail, onReady }) {
  const box = useRef(null);
  const scene = useRef(null);
  const latest = useRef(handlers);
  const shown = useRef({ match: null, moves: [], ended: false });
  const queue = useRef(Promise.resolve());
  const fail = useRef(onFail);
  const ready = useRef(onReady);
  useEffect(() => {
    latest.current = handlers;
    fail.current = onFail;
    ready.current = onReady;
  });

  const first = useRef({ themeId, still });
  useEffect(() => {
    let s;
    try {
      s = createScene(box.current, {
        ...first.current,
        onTap: (hit) => latest.current.tap(hit),
        onDrag: (square, probe) => latest.current.drag(square, probe),
        onDrop: (from, to) => latest.current.drop(from, to),
        onHover: (hit) => latest.current.hover(hit),
        onSound: play,
      });
    } catch {
      fail.current();
      return undefined;
    }
    const lost = (event) => {
      event.preventDefault();
      fail.current();
    };
    const canvas = box.current.querySelector('canvas');
    canvas.addEventListener('webglcontextlost', lost);
    scene.current = s;
    shown.current = { match: null, moves: [], ended: false };
    queue.current = Promise.resolve();
    ready.current();
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      scene.current = null;
      s.dispose();
    };
  }, []);

  useEffect(() => scene.current?.setTheme(themeId), [themeId]);
  useEffect(() => scene.current?.setMarks(marks), [marks]);
  useEffect(() => scene.current?.setSelected(selected), [selected, moves]);

  const { top, right, bottom, left } = inset;
  useEffect(() => {
    scene.current?.setAttract(!live);
    void scene.current?.setView({ side, view: live ? view : 'masa', inset: { top, right, bottom, left } });
  }, [side, view, top, right, bottom, left, live]);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    const before = shown.current;
    const history = chess.history({ verbose: true });
    const key = live ? match : 'menu';
    const fresh = before.match !== key;
    const added = moves.length - before.moves.length;
    const grows = !fresh && added > 0 && added <= 2 && before.moves.every((m, i) => m === moves[i]);
    shown.current = { match: key, moves, ended: grows ? before.ended : false };
    const board = chess.board().flat().filter(Boolean);
    const run = (job) => {
      queue.current = queue.current.then(() => (scene.current === s ? job() : undefined));
    };
    if (grows) for (const move of history.slice(-added)) run(() => s.playMove(move));
    else if (fresh || added !== 0 || before.ended) {
      run(() => {
        s.resetLight();
        const placed = s.setPosition(board, capturedFrom(history), !fresh);
        // Yeni oyunda taşlar yukarıdan iner; yarım kalan oyuna dönüldüyse masa olduğu gibi açılır
        return fresh && live && !moves.length ? s.enter() : placed;
      });
    }
  }, [chess, moves, match, live]);

  useEffect(() => {
    if (!loser || !live || shown.current.ended) return;
    shown.current.ended = true;
    queue.current = queue.current.then(() => scene.current?.finale(loser));
  }, [loser, live, moves]);

  return <div ref={box} style={{ position: 'absolute', inset: 0 }} role="img" aria-label="Üç boyutlu satranç tahtası. Klavye ya da ekran okuyucu için ayarlardan düz tahtaya geçebilirsin." />;
}
