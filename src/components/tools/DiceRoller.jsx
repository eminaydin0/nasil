import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Segment } from './ui/kit';
import { vibrate } from './party/useCountdown';

// Üç boyutlu masa ayrı pakette; yalnızca bu araç açılınca iner
const Dice3D = lazy(() => import('./three/Dice3D'));

/** WebGL yoksa ya da kullanıcı hareket azaltmayı seçtiyse düz zarlar kalır. */
function canUse3d() {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl'));
  } catch {
    return false;
  }
}
const SHAKE = 22;

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const roll = (count) => Array.from({ length: count }, () => Math.floor(Math.random() * 6) + 1);

function Die({ value, rolling }) {
  return (
    <span className={`tk-tile tk-die${rolling ? ' tk-die--roll' : ''}`}>
      {Array.from({ length: 9 }, (_, cell) =>
        PIPS[value].includes(cell) ? <i key={cell} className={value === 1 ? 'is-one' : undefined} /> : <span key={cell} />
      )}
    </span>
  );
}

export default function DiceRoller() {
  const [count, setCount] = useState(2);
  const [values, setValues] = useState([6, 5]);
  const [rolling, setRolling] = useState(false);
  const [history, setHistory] = useState([]);
  const [solid, setSolid] = useState(canUse3d);
  const [throwId, setThrowId] = useState(0);
  const timer = useRef(0);
  const busy = useRef(false);

  useEffect(() => () => window.clearInterval(timer.current), []);

  const finish = useCallback((next) => {
    busy.current = false;
    setValues(next);
    setRolling(false);
    setHistory((list) => [next, ...list].slice(0, 12));
    vibrate(60);
  }, []);

  const throwDice = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setRolling(true);
    vibrate(30);
    if (solid) {
      setThrowId((id) => id + 1);
      return;
    }
    let left = 8;
    timer.current = window.setInterval(() => {
      const next = roll(count);
      setValues(next);
      left -= 1;
      if (left > 0) return;
      window.clearInterval(timer.current);
      finish(next);
    }, 80);
  }, [solid, count, finish]);

  // Telefonu sallayınca da atılır
  useEffect(() => {
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return undefined;
    let last = 0;
    const onMotion = (event) => {
      const a = event.accelerationIncludingGravity;
      if (!a) return;
      const force = Math.abs(Math.hypot(a.x || 0, a.y || 0, a.z || 0) - 9.8);
      const now = Date.now();
      if (force < SHAKE || now - last < 1200) return;
      last = now;
      throwDice();
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [throwDice]);

  // iPhone sallama iznini yalnızca bir dokunuşun içinde sorar
  const press = () => {
    const ask = window.DeviceMotionEvent?.requestPermission;
    if (typeof ask === 'function') ask.call(window.DeviceMotionEvent).catch(() => {});
    throwDice();
  };

  const sum = values.reduce((a, b) => a + b, 0);
  const double = count === 2 && values[0] === values[1];
  const result = rolling ? 'Yuvarlanıyor…' : history.length ? (count === 1 ? `${sum} geldi` : `Toplam ${sum}${double ? ', çift!' : ''}`) : 'Atmak için masaya dokun ya da telefonu salla';

  return (
    <div className="tk-narrow tk-stack">
      <Segment
        label="Zar sayısı"
        value={count}
        disabled={rolling}
        onChange={(next) => {
          setCount(next);
          setValues(roll(next));
          setHistory([]);
        }}
        options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: n }))}
      />
      {solid ? (
        <button type="button" className="tk-dice tk-dice--solid" onClick={press} aria-label="Zarları at">
          <Suspense fallback={null}>
            <Dice3D count={count} values={values} throwId={throwId} onSettle={finish} onImpact={() => vibrate(8)} onFail={() => setSolid(false)} />
          </Suspense>
        </button>
      ) : (
        <button type="button" className={`tk-dice${count > 3 ? ' tk-dice--many' : ''}`} onClick={press} aria-label="Zarları at">
          {values.map((value, i) => (
            <Die key={i} value={value} rolling={rolling} />
          ))}
        </button>
      )}
      <p className="tk-title tk-note--center" style={{ fontSize: '1.5rem' }} role="status">
        {result}
      </p>
      <button type="button" className="tk-btn tk-btn--main tk-btn--big" onClick={press} disabled={rolling}>
        {count === 1 ? 'Zarı at' : 'Zarları at'}
      </button>
      {history.length > 1 ? (
        <div>
          <span className="tk-label">Önceki atışlar</span>
          <div className="tk-chips" style={{ gap: '0.9rem' }}>
            {history.slice(1).map((dice, i) => (
              <span key={history.length - i} style={{ display: 'inline-flex', gap: 3 }}>
                {dice.map((value, d) => (
                  <span className="tk-mini" key={d}>
                    {value}
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
