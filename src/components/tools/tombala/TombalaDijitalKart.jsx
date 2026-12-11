import { useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, PartyPopper, RefreshCw } from 'lucide-react';
import { tool } from '../toolStyles';
import {
  cardNumbers,
  cardStatusLabel,
  completedRows,
  generateCard,
  isValidCard,
  ROWS,
} from '../../../lib/tombala';
import { readStored, writeStored } from './storage';
import TombalaCard from './TombalaCard';

const STORAGE_KEY = 'kuraline_tombala_kart_v1';

function loadInitial() {
  const saved = readStored(STORAGE_KEY, null);
  if (saved && isValidCard(saved.card)) {
    const numbers = new Set(cardNumbers(saved.card));
    const marked = Array.isArray(saved.marked) ? saved.marked.filter((n) => numbers.has(n)) : [];
    return { card: saved.card, marked };
  }
  return { card: generateCard(), marked: [] };
}

export default function TombalaDijitalKart() {
  const [state, setState] = useState(loadInitial);
  const { card, marked } = state;

  const rowsDone = useMemo(() => completedRows(card, marked), [card, marked]);
  const status = cardStatusLabel(rowsDone);
  const prevRowsRef = useRef(rowsDone);

  useEffect(() => {
    writeStored(STORAGE_KEY, state);
  }, [state]);

  // Yeni çinko / tombala anında telefonu titret.
  useEffect(() => {
    if (rowsDone > prevRowsRef.current && typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(rowsDone >= ROWS ? [120, 60, 120, 60, 240] : 160);
    }
    prevRowsRef.current = rowsDone;
  }, [rowsDone]);

  const toggle = (n) => {
    setState((prev) => ({
      ...prev,
      marked: prev.marked.includes(n) ? prev.marked.filter((m) => m !== n) : [...prev.marked, n],
    }));
  };

  const newCard = () => {
    if (marked.length > 0 && !window.confirm('Yeni kart alınsın mı? İşaretler silinir.')) return;
    setState({ card: generateCard(), marked: [] });
  };

  const clearMarks = () => {
    setState((prev) => ({ ...prev, marked: [] }));
  };

  return (
    <div className="tombala-phone">
      <p className="tombala-phone-intro">
        Sayılar torbadan çekilip okundukça kartında olanlara dokun. Satır dolunca çinko, kart
        dolunca tombala yazar. Kart bu telefonda saklanır; sayfayı kapatsan da geri gelir.
      </p>

      <div className={`tombala-phone-card${rowsDone >= ROWS ? ' tombala-phone-card--win' : ''}`}>
        <TombalaCard card={card} marked={marked} onToggle={toggle} />
      </div>

      <div className="tombala-phone-status" aria-live="polite">
        {status ? (
          <span className={`tombala-status${rowsDone >= ROWS ? ' tombala-status--win' : ''}`}>
            <PartyPopper size={18} aria-hidden />
            {status}
          </span>
        ) : (
          <span className="tombala-status tombala-status--idle">
            {marked.length} / 15 sayı işaretli
          </span>
        )}
      </div>

      <div className="tombala-phone-actions">
        <button type="button" onClick={clearMarks} className={tool.secondaryBtn} disabled={marked.length === 0}>
          <Eraser size={16} aria-hidden />
          Temizle
        </button>
        <button type="button" onClick={newCard} className={tool.secondaryBtn}>
          <RefreshCw size={16} aria-hidden />
          Yeni kart
        </button>
      </div>
    </div>
  );
}
