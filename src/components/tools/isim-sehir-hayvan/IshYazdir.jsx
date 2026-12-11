import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import { tool } from '../toolStyles';

const PRINT_CLASS = 'ish-printing';
const ROW_OPTIONS = [10, 12, 15, 20];

// A4 yatayda satırlara ~150 mm kalır; satır yüksekliği sayfayı doldursun, taşmasın.
const rowHeightMm = (rows) => Math.min(14, Math.floor((150 / rows) * 10) / 10);

function Sheet({ categories, rows, variant }) {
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
      <p className="ish-sheet-foot">Farklı cevap 10 · aynı cevap 5 · boş 0 — kuraline.xyz/araclar/isim-sehir-hayvan</p>
    </div>
  );
}

export default function IshYazdir({ game }) {
  const { categories } = game;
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
    <div className="tombala-print-tool">
      <div className="tombala-print-form">
        <div>
          <p className={tool.label}>Satır sayısı (tur)</p>
          <div className="ish-segment">
            {ROW_OPTIONS.map((n) => (
              <button
                key={n}
                type="button"
                className={`ish-segment-btn${rows === n ? ' ish-segment-btn--on' : ''}`}
                aria-pressed={rows === n}
                onClick={() => setRows(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="ish-copies" className={tool.label}>
            Kaç kopya (oyuncu sayısı)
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
            className={tool.input}
          />
        </div>
        <button type="button" onClick={print} className={tool.primaryBtn}>
          <Printer size={18} aria-hidden />
          Yazdır / PDF kaydet
        </button>
        <p className="tombala-hint ish-hint-left">
          Kâğıt, Oyun sekmesindeki kategorilerle çıkar ({categories.length} sütun). Her kopya ayrı A4 yatay
          sayfadır. Yazdırma penceresinden PDF olarak da kaydedilir.
        </p>
      </div>

      <div className="ish-sheet-preview">
        <Sheet categories={categories} rows={Math.min(rows, 6)} variant="screen" />
        <p className="tombala-hint">Önizleme ilk 6 satırı gösterir; kâğıtta {rows} satır olur.</p>
      </div>

      {createPortal(
        <div className="ish-print-sheet" aria-hidden>
          {Array.from({ length: Math.min(12, Math.max(1, Math.floor(Number(copies)) || 1)) }, (_, i) => (
            <Sheet key={i} categories={categories} rows={rows} variant="print" />
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}
