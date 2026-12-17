import { useEffect, useRef, useState } from 'react';
import { Segment } from './ui/kit';
import { vibrate } from './party/useCountdown';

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
  const timer = useRef(0);

  useEffect(() => () => window.clearInterval(timer.current), []);

  const throwDice = () => {
    if (rolling) return;
    setRolling(true);
    vibrate(30);
    let left = 8;
    timer.current = window.setInterval(() => {
      const next = roll(count);
      setValues(next);
      left -= 1;
      if (left > 0) return;
      window.clearInterval(timer.current);
      setRolling(false);
      setHistory((list) => [next, ...list].slice(0, 12));
      vibrate(60);
    }, 80);
  };

  const sum = values.reduce((a, b) => a + b, 0);
  const double = count === 2 && values[0] === values[1];
  const result = rolling ? 'Yuvarlanıyor…' : history.length ? (count === 1 ? `${sum} geldi` : `Toplam ${sum}${double ? ', çift!' : ''}`) : 'Atmak için masaya dokun';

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
      <button type="button" className={`tk-dice${count > 3 ? ' tk-dice--many' : ''}`} onClick={throwDice} aria-label="Zarları at">
        {values.map((value, i) => (
          <Die key={i} value={value} rolling={rolling} />
        ))}
      </button>
      <p className="tk-title tk-note--center" style={{ fontSize: '1.5rem' }} role="status">
        {result}
      </p>
      <button type="button" className="tk-btn tk-btn--main tk-btn--big" onClick={throwDice} disabled={rolling}>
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
