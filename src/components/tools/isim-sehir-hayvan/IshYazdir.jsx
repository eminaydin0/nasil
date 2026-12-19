import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { Segment } from '../ui/kit';

const PRINT_CLASS = 'ish-printing';
const ROW_OPTIONS = [10, 12, 15, 20];

// A4 yatayda satırlara ~150 mm kalır; satır yüksekliği sayfayı doldursun, taşmasın.
const rowHeightMm = (rows) => Math.min(14, Math.floor((150 / rows) * 10) / 10);

function PaperSheet({ categories, rows, variant }) {
  return (
    <div className={`ish-sheet ish-sheet--${variant}`} style={{ '--ish-row-h': `${rowHeightMm(rows)}mm` }}>
      <div className="ish-sheet-head">
        <strong>İsim Şehir Hayvan</strong>
        <span>Oyuncu: ______________________</span>
      </div>
      <table className="ish-sheet-table">
        <thead>
          <tr>
            <th className="ish-sheet-letter">Harf</th>
            {categories.map((c) => (
              <th key={c}>{c}</th>
            ))}
            <th className="ish-sheet-score">Puan</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, i) => (
            <tr key={i}>
              <td className="ish-sheet-letter" />
              {categories.map((c) => (
                <td key={c} />
              ))}
              <td className="ish-sheet-score" />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={categories.length + 1} className="ish-sheet-total-label">
              Toplam
            </td>
            <td className="ish-sheet-score" />
          </tr>
        </tfoot>
      </table>
      <p className="ish-sheet-foot">Farklı 10 · aynı 5 · aynıların kaybettiği 5'ler farklı yazana · boşun 10'u yazanlara — kuraline.xyz/araclar/isim-sehir-hayvan</p>
    </div>
  );
}

export default function IshYazdir({ categories, onBack }) {
  const [rows, setRows] = useState(12);
  const [copies, setCopies] = useState(4);

  useEffect(() => {
    const cleanup = () => document.body.classList.remove(PRINT_CLASS);
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    };
  }, []);

  const print = () => {
    document.body.classList.add(PRINT_CLASS);
    window.print();
  };

  return (
    <div className="tk-split">
      <div className="ish-sheet-preview" style={{ minWidth: 0 }}>
        <PaperSheet categories={categories} rows={Math.min(rows, 6)} variant="screen" />
      </div>
      <div className="tk-stack">
        <div>
          <span className="tk-label">Bir kâğıtta kaç harf?</span>
          <Segment label="Satır sayısı" value={rows} onChange={setRows} options={ROW_OPTIONS.map((n) => ({ value: n, label: n }))} />
        </div>
        <div>
          <label htmlFor="ish-copies" className="tk-label">
            Kaç kişi için? (en çok 12)
          </label>
          <input
            id="ish-copies"
            type="number"
            min={1}
            max={12}
            inputMode="numeric"
            value={copies}
            onChange={(e) => setCopies(e.target.value)}
            onBlur={() => setCopies(Math.min(12, Math.max(1, Math.floor(Number(copies)) || 1)))}
            className="tk-input tk-input--num"
          />
        </div>
        <button type="button" onClick={print} className="tk-btn tk-btn--main tk-btn--big">
          <Printer size={19} aria-hidden />
          Yazdır ya da PDF kaydet
        </button>
        <p className="tk-note">Herkese ayrı bir A4 yatay sayfa çıkar.</p>
        <button type="button" onClick={onBack} className="tk-btn tk-btn--quiet">
          <ArrowLeft size={17} aria-hidden />
          Oyuna dön
        </button>
      </div>

      {createPortal(
        <div className="ish-print-sheet" aria-hidden>
          {Array.from({ length: Math.min(12, Math.max(1, Math.floor(Number(copies)) || 1)) }, (_, i) => (
            <PaperSheet key={i} categories={categories} rows={rows} variant="print" />
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}
