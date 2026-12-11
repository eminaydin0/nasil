import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, RefreshCw } from 'lucide-react';
import { tool } from '../toolStyles';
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

export default function TombalaKartYazdir() {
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
    <div className="tombala-print-tool">
      <div className="tombala-print-form">
        <div>
          <label htmlFor="tombala-count" className={tool.label}>
            Kart sayısı (1–{MAX_PRINT_CARDS})
          </label>
          <input
            id="tombala-count"
            type="number"
            min={1}
            max={MAX_PRINT_CARDS}
            inputMode="numeric"
            value={count}
            onChange={(e) => setCount(e.target.value)}
            onBlur={() => setCount(clampCount(count))}
            className={tool.input}
          />
        </div>
        <div>
          <label htmlFor="tombala-title" className={tool.label}>
            Kart başlığı (isteğe bağlı)
          </label>
          <input
            id="tombala-title"
            type="text"
            maxLength={40}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={tool.input}
            placeholder="Örn. Aile Tombalası 2027"
          />
        </div>
        <div className="tombala-print-actions">
          <button type="button" onClick={regenerate} className={tool.secondaryBtn}>
            <RefreshCw size={16} aria-hidden />
            Kartları üret
          </button>
          <button type="button" onClick={print} className={tool.primaryBtn}>
            <Printer size={18} aria-hidden />
            Yazdır / PDF kaydet
          </button>
        </div>
        <p className="tombala-hint">
          Her kart farklıdır: 15 sayı, her satırda 5 sayı. A4 sayfaya 12 kart sığar. Yazdırma
          penceresinde “PDF olarak kaydet” seçilirse dosya olarak iner.
        </p>
      </div>

      <div className="tombala-print-preview">
        {cards.map((card, index) => (
          <TombalaCard key={index} card={card} label={labelFor(index)} />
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
