import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Printer, RefreshCw } from 'lucide-react';
import { generateCards, MAX_PRINT_CARDS } from '../../../lib/tombala';
import TombalaCard from './TombalaCard';

const DEFAULT_COUNT = 6;
const DEFAULT_TITLE = 'Yılbaşı Tombalası';
const PRINT_CLASS = 'tombala-printing';

function clampCount(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(MAX_PRINT_CARDS, n);
}

export default function TombalaKartYazdir({ onBack }) {
  const [count, setCount] = useState(DEFAULT_COUNT);
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [cards, setCards] = useState(() => generateCards(DEFAULT_COUNT));

  useEffect(() => {
    const cleanup = () => document.body.classList.remove(PRINT_CLASS);
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    };
  }, []);

  const regenerate = () => {
    const next = clampCount(count);
    setCount(next);
    setCards(generateCards(next));
  };

  const print = () => {
    document.body.classList.add(PRINT_CLASS);
    window.print();
  };

  const cleanTitle = title.trim();
  const labelFor = (index) => `${cleanTitle ? `${cleanTitle} · ` : ''}Kart ${index + 1}`;

  return (
    <div className="tk-split">
      <div className="tk-stack" style={{ order: 1 }}>
        <div className="tk-row">
          <div className="tk-grow">
            <label htmlFor="tombala-count" className="tk-label">
              Kaç kart? (en çok {MAX_PRINT_CARDS})
            </label>
            <input
              id="tombala-count"
              type="number"
              min={1}
              max={MAX_PRINT_CARDS}
              inputMode="numeric"
              value={count}
              onChange={(e) => setCount(e.target.value)}
              onBlur={regenerate}
              className="tk-input tk-input--num"
            />
          </div>
          <div style={{ flex: '2 1 12rem' }}>
            <label htmlFor="tombala-title" className="tk-label">
              Kartın üstünde ne yazsın?
            </label>
            <input id="tombala-title" type="text" maxLength={40} value={title} onChange={(e) => setTitle(e.target.value)} className="tk-input" placeholder="Boş kalabilir" />
          </div>
        </div>
        <button type="button" onClick={print} className="tk-btn tk-btn--main tk-btn--big">
          <Printer size={19} aria-hidden />
          Yazdır ya da PDF kaydet
        </button>
        <button type="button" onClick={regenerate} className="tk-btn">
          <RefreshCw size={17} aria-hidden />
          Başka kartlar üret
        </button>
        <p className="tk-note">Bir A4 sayfaya 12 kart sığar. Her kart farklıdır.</p>
        <button type="button" onClick={onBack} className="tk-btn tk-btn--quiet">
          <ArrowLeft size={17} aria-hidden />
          Oyuna dön
        </button>
      </div>

      <div className="tk-print-preview">
        {cards.map((card, index) => (
          <TombalaCard key={index} card={card} label={labelFor(index)} variant="play" />
        ))}
      </div>

      {createPortal(
        <div className="tombala-print-sheet" aria-hidden>
          {cards.map((card, index) => (
            <TombalaCard key={index} card={card} label={labelFor(index)} variant="print" />
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}
