import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Box, Grid2X2, Lightbulb, Settings2, Undo2 } from 'lucide-react';
import type { Move } from 'chess.js';
import { START_FEN, boardFen, modeOf } from '../../lib/satranc/modes';
import { openingName } from '../../lib/satranc/openings';
import { other, replay } from '../../lib/satranc/table';
import { ACCUSATIVE, NAMES, describe, isRisky, resultText, threat } from '../../lib/satranc/teach';
import type { Color, PieceSymbol, Square, Table } from '../../lib/satranc/types';
import { Segment, Sheet, Switch } from '../tools/ui/kit.jsx';
import Board2D, { type Mark } from './Board2D';
import PieceIcon from './PieceIcon';
import { THEMES } from './three/themes';
import css from './Satranc.module.css';
import type { Prefs } from './usePrefs';

const Board3D = lazy(() => import('./Board3D.jsx'));
const WORTH: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const ORDER = 'qrbnp';
const TR: Record<string, string> = { N: 'A', B: 'F', R: 'K', Q: 'V', K: 'Ş' };
/** Af3, Vxd5 gibi Türkçe yazım */
const turkish = (san: string) => san.replace(/[NBRQK]/g, (c) => TR[c]);
type Hit = { piece: Square | null; ground: Square | null };
const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type Props = {
  table: Table;
  me: Color;
  foe: string;
  foeNote?: string;
  myName: string;
  prefs: Prefs;
  setPrefs: (patch: Partial<Prefs>) => void;
  live: boolean; // oyun sürüyor ya da bitti; değilse menü açıktır
  thinking: boolean;
  online: boolean;
  menu: ReactNode; // oyun yokken gösterilen panel
  note: ReactNode;
  result: ReactNode; // oyun sonu düğmeleri
  actions?: ReactNode; // online oyunda beraberlik / bırak
  hint: string | null;
  onHint: () => void;
  onUndo: () => void;
  onMove: (uci: string) => void;
};

/** Tahta ve çevresi. Sahne menüden oyuna geçerken kapanmaz: kamera aynı masaya iner. */
export default function Stage({ table, me, foe, foeNote, myName, prefs, setPrefs, live, thinking, online, menu, note, result, actions, hint, onHint, onUndo, onMove }: Props) {
  const { moves, match } = table;
  const fen = boardFen(table); // menüde seçilen modun önizlemesi
  const chess = useMemo(() => replay(moves, fen), [moves, fen]);
  const history = useMemo(() => chess.history({ verbose: true }), [chess]);
  const [picked, setPicked] = useState<{ square: Square; at: string } | null>(null);
  const [promo, setPromo] = useState<{ from: Square; to: Square; at: string } | null>(null);
  const [settings, setSettings] = useState(false);
  const [broken, setBroken] = useState(false); // WebGL açılamadı
  const [ready, setReady] = useState(false);
  const [still] = useState(prefersStill);
  const flat = prefs.flat || broken;

  // Seçim yalnız yapıldığı konumda geçerlidir; hamle oynanınca kendiliğinden düşer
  const at = `${match}-${moves.length}`;
  const selected = live && picked?.at === at ? picked.square : null;
  const choosing = live && promo?.at === at ? promo : null;
  const myTurn = live && table.phase === 'playing' && chess.turn() === me && !thinking;
  const legal: Move[] = useMemo(() => (selected && myTurn && chess.get(selected)?.color === me ? chess.moves({ square: selected, verbose: true }) : []), [chess, selected, myTurn, me]);
  const danger = useMemo(() => (live && prefs.teach && !online && myTurn ? threat(chess, me) : null), [chess, live, prefs.teach, online, myTurn, me]);

  const marks = useMemo(() => {
    const out: Mark[] = [];
    if (!live) return out;
    const last = history[history.length - 1];
    if (last) out.push({ square: last.from, kind: 'last' }, { square: last.to, kind: 'last' });
    if (chess.inCheck() && table.phase === 'playing') {
      const king = chess.findPiece({ type: 'k', color: chess.turn() })[0];
      if (king) out.push({ square: king, kind: 'check' });
    }
    if (selected) {
      out.push({ square: selected, kind: 'from' });
      const seen = new Set<string>();
      for (const m of legal) {
        if (seen.has(m.to)) continue;
        seen.add(m.to);
        const risky = prefs.teach && !online && isRisky(chess.fen(), m);
        out.push({ square: m.to, kind: risky ? 'risk' : m.captured ? 'take' : 'dot' });
      }
    } else if (hint && myTurn) out.push({ square: hint.slice(0, 2) as Square, kind: 'hint' }, { square: hint.slice(2, 4) as Square, kind: 'hint' });
    else for (const square of danger?.squares ?? []) out.push({ square, kind: 'risk' });
    return out;
  }, [live, history, chess, table.phase, selected, legal, hint, myTurn, danger, prefs.teach, online]);

  const go = (from: Square, to: Square) => {
    const options = chess.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (!myTurn || !options.length) return false;
    if (options[0].promotion) {
      setPromo({ from, to, at });
      return false;
    }
    onMove(from + to);
    return true;
  };
  const isMine = (square: Square | null) => Boolean(square && chess.get(square)?.color === me);
  const isTarget = (square: Square | null) => Boolean(square && legal.some((m) => m.to === square));
  const select = (square: Square | null) => setPicked(square ? { square, at } : null);
  /** Uzun taş arkasındaki kareyi örter: önce oynanabilecek kareye bakılır, sonra taşa. */
  const tap = ({ piece, ground }: Hit) => {
    if (!live || choosing) return;
    const target = isTarget(piece) ? piece : isTarget(ground) && !isMine(ground) ? ground : null;
    if (selected && target) {
      go(selected, target);
      return;
    }
    const next = piece ?? ground;
    // Rakibin taşına dokununca da nasıl gittiği anlatılır
    select(next && next !== selected && chess.get(next) ? next : null);
  };
  const handlers = {
    tap,
    drag: (square: Square, probe: boolean) => {
      const ok = myTurn && !choosing && isMine(square);
      if (ok && !probe) select(square);
      return ok;
    },
    drop: (from: Square, to: Square) => from !== to && go(from, to),
    hover: ({ piece, ground }: Hit) => (!myTurn || choosing ? null : isTarget(piece) ? piece : isTarget(ground) ? ground : isMine(piece) ? piece : null),
  };

  // Panelin kapladığı yer sahneye bildirilir; tahta kalan alana sığar
  const root = useRef<HTMLDivElement>(null);
  const [inset, setInset] = useState({ top: 0, right: 0, bottom: 0, left: 0 });
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    const measure = () => {
      const box = el.getBoundingClientRect();
      const next = { top: 0, right: 0, bottom: 0, left: 0 };
      for (const panel of el.querySelectorAll<HTMLElement>('[data-edge]')) {
        const p = panel.getBoundingClientRect();
        const edge = getComputedStyle(panel).getPropertyValue('--edge').trim();
        if (edge === 'top') next.top = Math.max(next.top, p.bottom - box.top);
        if (edge === 'bottom') next.bottom = Math.max(next.bottom, box.bottom - p.top);
        if (edge === 'right') next.right = Math.max(next.right, box.right - p.left);
      }
      const round = Object.fromEntries(Object.entries(next).map(([k, v]) => [k, Math.round(v)])) as typeof next;
      setInset((old) => (JSON.stringify(old) === JSON.stringify(round) ? old : round));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    el.querySelectorAll('[data-edge]').forEach((p) => observer.observe(p));
    measure();
    return () => observer.disconnect();
  }, [live]);

  const loser = table.result?.winner ? other(table.result.winner) : null;
  // Sonuç kartı, şahın devrilişi izlendikten sonra açılır
  const over = live && table.phase === 'over';
  const wait = over && loser && !flat && !still ? 2900 : 500;
  const [revealed, setRevealed] = useState('');
  useEffect(() => {
    if (!over) return undefined;
    const timer = window.setTimeout(() => setRevealed(at), wait);
    return () => window.clearTimeout(timer);
  }, [over, at, wait]);
  const ending = over && revealed === at && table.result ? resultText(table.result, me, foe) : null;

  const captured = (by: Color) => history.filter((m) => m.captured && m.color === by).map((m) => m.captured as PieceSymbol).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const worth = (c: Color) => captured(c).reduce((sum, t) => sum + WORTH[t], 0);
  const plate = (color: Color, name: string, sub?: string) => {
    const taken = captured(color);
    const lead = worth(color) - worth(other(color));
    const active = table.phase === 'playing' && chess.turn() === color;
    return (
      <div className={`${css.plate} ${active ? css.active : ''}`}>
        <PieceIcon type="k" color={color} className={css.badge} />
        <strong>{name}</strong>
        {sub ? <small>{sub}</small> : null}
        <span className={css.taken} aria-label={taken.length ? `Aldıkları: ${taken.map((t) => NAMES[t]).join(', ')}` : undefined}>
          {taken.map((t, i) => (
            <PieceIcon key={i} type={t} color={other(color)} />
          ))}
          {lead > 0 ? <em>+{lead}</em> : null}
        </span>
      </div>
    );
  };

  const opening = fen === START_FEN && moves.length > 1 && moves.length < 22 ? openingName(moves) : null;
  const say = over
    ? chess.isCheckmate() ? 'Şah mat.' : 'Oyun bitti.'
    : selected
    ? describe(chess, selected)
    : hint && myTurn
      ? `Öneri: ${ACCUSATIVE[chess.get(hint.slice(0, 2) as Square)?.type ?? 'p']} ${hint.slice(2, 4)} karesine oyna.`
      : danger?.text ?? (thinking ? `${foe} düşünüyor…` : myTurn ? (chess.inCheck() ? 'Şah! Şahını kurtar.' : moves.length < 2 ? table.mode !== 'klasik' ? `${modeOf(table.mode).note} Sıra sende.` : 'Sıra sende. Bir taşa dokun, gidebileceği yerleri gör.' : opening ? `Sıra sende. Oynanan açılış: ${opening}.` : 'Sıra sende.') : `Sıra ${foe} oyuncusunda.`);

  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [moves.length]);

  return (
    <div className={`${css.stage} ${live ? css.live : ''}`} ref={root}>
      {flat ? (
        <div className={css.flatWrap} style={{ inset: `${inset.top}px ${inset.right}px ${inset.bottom}px 0` }}>
          <Board2D fen={fen} chess={chess} history={history} side={me} marks={marks} themeId={prefs.theme} still={still} loser={over ? loser : null} handlers={handlers} />
        </div>
      ) : (
        <Suspense fallback={null}>
          <div className={`${css.scene} ${ready ? css.shown : ''}`}>
            <Board3D fen={fen} chess={chess} moves={moves} match={match} live={live} side={me} inset={inset} themeId={prefs.theme} still={still} marks={marks} selected={selected && isMine(selected) && myTurn ? selected : null} loser={over ? loser : null} handlers={handlers} onFail={() => setBroken(true)} onReady={() => setReady(true)} />
          </div>
          {ready ? null : <p className={css.loading}>Taşlar diziliyor…</p>}
        </Suspense>
      )}

      {live ? (
        <>
          <div className={css.foe} data-edge>
            {plate(other(me), foe, foeNote)}
          </div>
          <ol className={css.moves} ref={list} aria-label="Hamleler">
            {Array.from({ length: Math.ceil(history.length / 2) }, (_, i) => (
              <li key={i}>
                <span>{turkish(history[i * 2].san)}</span>
                <span>{history[i * 2 + 1] ? turkish(history[i * 2 + 1].san) : ''}</span>
              </li>
            ))}
          </ol>
          <div className={css.mine} data-edge>
            {ending ? (
              <section className={css.ending} aria-live="assertive">
                <h2>{ending.title}</h2>
                <p>{ending.detail}</p>
                <small>
                  {table.mode === 'klasik' ? '' : `${modeOf(table.mode).label}, `}
                  {Math.ceil(moves.length / 2)} hamle{table.takeback ? `, ${table.takeback} geri alma` : ''}
                </small>
                {result}
              </section>
            ) : (
              <>
                {note}
                <p className={`${css.coach} ${danger && !selected && !hint ? css.warn : ''}`} role="status">
                  {say}
                </p>
                {plate(me, myName)}
                <div className={css.tools}>
                  {online ? (
                    actions
                  ) : (
                    <>
                      <button type="button" onClick={onUndo} disabled={moves.length < (me === 'w' ? 1 : 2) || thinking}>
                        <Undo2 size={20} aria-hidden />
                        Geri al
                      </button>
                      <button type="button" onClick={onHint} disabled={!myTurn}>
                        <Lightbulb size={20} aria-hidden />
                        İpucu
                      </button>
                    </>
                  )}
                  <button type="button" onClick={() => setPrefs({ flat: !flat })} disabled={broken}>
                    {flat ? <Box size={20} aria-hidden /> : <Grid2X2 size={20} aria-hidden />}
                    {flat ? '3D tahta' : '2D tahta'}
                  </button>
                  <button type="button" onClick={() => setSettings(true)}>
                    <Settings2 size={20} aria-hidden />
                    Ayarlar
                  </button>
                </div>
              </>
            )}
          </div>
        </>
      ) : (
        <div className={css.menu} data-edge>
          {menu}
        </div>
      )}

      {choosing ? (
        <div className={css.promo} role="dialog" aria-label="Piyon hangi taş olsun?">
          <p>Piyonun son sıraya vardı. Ne olsun?</p>
          <div>
            {(['q', 'r', 'b', 'n'] as const).map((type) => (
              <button
                key={type}
                type="button"
                autoFocus={type === 'q'}
                onClick={() => {
                  setPromo(null);
                  onMove(choosing.from + choosing.to + type);
                }}
              >
                <PieceIcon type={type} color={me} />
                {NAMES[type]}
              </button>
            ))}
          </div>
          <button type="button" className={css.cancel} onClick={() => setPromo(null)}>
            Vazgeç
          </button>
        </div>
      ) : null}

      {settings ? (
        <Sheet title="Ayarlar" onClose={() => setSettings(false)}>
          <div className={css.settings}>
            <div>
              <span>Görünüm</span>
              <Segment label="Görünüm" value={flat} disabled={broken} onChange={(next: boolean) => setPrefs({ flat: next })} options={[{ value: false, label: '3D' }, { value: true, label: '2D' }]} />
            </div>
            <div>
              <span>Takım</span>
              <Segment label="Takım" value={prefs.theme} onChange={(theme: string) => setPrefs({ theme })} options={Object.entries(THEMES).map(([value, t]) => ({ value, label: t.label }))} />
            </div>
            <Switch label={online ? 'Öğretmen: taşları anlatsın' : 'Öğretmen: tehlikeyi kırmızı göstersin'} checked={prefs.teach} onChange={(teach: boolean) => setPrefs({ teach })} />
            {broken ? <p>Bu cihazda 3D tahta açılamadı, 2D ile oynuyorsun.</p> : null}
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
