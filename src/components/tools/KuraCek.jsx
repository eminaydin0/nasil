import { useEffect, useRef, useState } from 'react';
import { MessageCircle, RotateCcw } from 'lucide-react';
import { shuffle } from '../../lib/shuffle';
import { Confetti, Segment, Switch } from './ui/kit';
import { useStored } from './ui/hooks';
import { rememberNames } from './ui/roster';
import ListEditor from './ui/ListEditor';
import ShareSheet from './ui/ShareSheet';
import { vibrate } from './party/useCountdown';

/** winners: [{ name, index }] — index, listedeki satır; aynı isim iki kez yazılabilir. */
function sanitize(raw) {
  const names = Array.isArray(raw?.names) ? raw.names.filter((n) => typeof n === 'string').slice(0, 60) : [];
  return {
    names,
    winners: Array.isArray(raw?.winners) ? raw.winners.filter((w) => w && names[w.index] === w.name) : [],
    drop: raw?.drop !== false,
    count: [1, 2, 3, 5].includes(raw?.count) ? raw.count : 1,
  };
}

export default function KuraCek() {
  const [state, setState] = useStored('kuraline_kura_v1', sanitize);
  const [shown, setShown] = useState(null);
  const [busy, setBusy] = useState(false);
  const [share, setShare] = useState(false);
  const timer = useRef(0);
  const { names, winners, drop, count } = state;
  const out = drop ? winners.map((w) => w.index) : [];
  const pool = names.map((name, index) => ({ name, index })).filter((entry) => !out.includes(entry.index));
  const take = Math.min(count, pool.length);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const draw = () => {
    if (busy || !pool.length) return;
    rememberNames(names);
    const picked = shuffle(pool).slice(0, take);
    setBusy(true);
    let delay = 50;
    const tick = () => {
      setShown([pool[Math.floor(Math.random() * pool.length)].name]);
      delay *= 1.13;
      if (delay < 330) {
        timer.current = window.setTimeout(tick, delay);
        return;
      }
      setShown(picked.map((p) => p.name));
      setBusy(false);
      vibrate([60, 60, 140]);
      setState((s) => ({ ...s, winners: [...s.winners, ...picked] }));
    };
    tick();
  };

  const result = !busy && shown;

  return (
    <div className="tk-split">
      <div className="tk-stack">
        <div className={`tk-panel tk-draw${busy ? ' tk-draw--busy' : ''}`} style={{ position: 'relative' }}>
          {result ? <Confetti key={winners.length} /> : null}
          <div className="tk-tile" role="status">
            <small>{busy ? 'Çekiliyor…' : result ? (shown.length > 1 ? 'Kazananlar' : 'Kazanan') : pool.length ? `Torbada ${pool.length} isim var` : 'Torba boş'}</small>
            <strong>{shown ? shown.join(', ') : '?'}</strong>
          </div>
        </div>
        <button type="button" className="tk-btn tk-btn--main tk-btn--big" onClick={draw} disabled={busy || !pool.length}>
          {take > 1 ? `${take} isim çek` : 'Kura çek'}
        </button>
        {winners.length ? (
          <>
            <ol className="tk-rank">
              {winners.map((winner, i) => (
                <li key={i}>
                  <span>{i + 1}.</span>
                  <span>{winner.name}</span>
                </li>
              ))}
            </ol>
            <div className="tk-row">
              <button type="button" className="tk-btn tk-btn--wa tk-grow" onClick={() => setShare(true)}>
                <MessageCircle size={18} aria-hidden />
                Sonucu gruba at
              </button>
              <button
                type="button"
                className="tk-btn tk-btn--quiet tk-grow"
                disabled={busy}
                onClick={() => {
                  setShown(null);
                  setState({ ...state, winners: [] });
                }}
              >
                <RotateCcw size={17} aria-hidden />
                Baştan başla
              </button>
            </div>
          </>
        ) : null}
      </div>

      <div className="tk-stack">
        <ListEditor
          items={names}
          out={out}
          label="Katılanlar"
          placeholder="İsim yaz"
          onChange={(next, removed) =>
            !busy &&
            setState({
              ...state,
              names: next,
              winners:
                removed === undefined
                  ? winners
                  : winners
                      .filter((w) => w.index !== removed)
                      .map((w) => (w.index > removed ? { ...w, index: w.index - 1 } : w)),
            })
          }
        />
        <div>
          <span className="tk-label">Tek seferde kaç isim çıksın?</span>
          <Segment label="Kazanan sayısı" value={count} onChange={(next) => setState({ ...state, count: next })} options={[1, 2, 3, 5].map((n) => ({ value: n, label: n }))} />
        </div>
        <Switch label="Çıkan bir daha çıkmasın" checked={drop} onChange={(next) => setState({ ...state, drop: next })} />
      </div>

      {share ? (
        <ShareSheet
          onClose={() => setShare(false)}
          data={{
            tool: 'Kura Çekme',
            path: '/araclar/kura-cek',
            heading: winners.length > 1 ? 'Kura sonucu' : `${winners[0].name} çıktı`,
            sub: `${names.length} isim arasından`,
            rows: winners.map((w) => ({ name: w.name })),
          }}
        />
      ) : null}
    </div>
  );
}
