import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { splitNames } from '../../../lib/shuffle';
import { RosterChips } from './kit';

/**
 * Çip listesi: tek tek yaz ya da WhatsApp'tan kopyalanan listeyi yapıştır.
 * out: çekilişte çıkmış, soluk gösterilen satırların sıra numaraları.
 */
export default function ListEditor({ items, onChange, label, placeholder, max = 60, roster = true, out = [] }) {
  const [draft, setDraft] = useState('');

  const add = (text) => {
    const fresh = splitNames(text, max - items.length);
    if (fresh.length) onChange([...items, ...fresh]);
  };

  return (
    <div className="tk-stack">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          add(draft);
          setDraft('');
        }}
      >
        <label className="tk-label" htmlFor="tk-list-input">
          {label} {items.length ? `(${items.length})` : ''}
        </label>
        <div className="tk-name">
          <input
            id="tk-list-input"
            className="tk-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onPaste={(event) => {
              const text = event.clipboardData.getData('text');
              if (!/[\n,;]/.test(text)) return;
              event.preventDefault();
              add(text);
            }}
            placeholder={placeholder}
            autoComplete="off"
            enterKeyHint="done"
            disabled={items.length >= max}
          />
          <button type="submit" className="tk-iconbtn" aria-label="Ekle" disabled={!draft.trim()}>
            <Plus size={20} aria-hidden />
          </button>
        </div>
      </form>
      {items.length ? (
        <div className="tk-chips">
          {items.map((item, i) => (
            <button
              key={`${item}-${i}`}
              type="button"
              className={`tk-chip${out.includes(i) ? ' tk-chip--out' : ''}`}
              onClick={() => onChange(items.filter((_, n) => n !== i), i)}
              aria-label={`${item} çıkar`}
            >
              {item}
              <X size={14} aria-hidden />
            </button>
          ))}
        </div>
      ) : (
        <p className="tk-note">Listeyi gruptan kopyaladıysan kutuya yapıştır, satır satır ayrılır.</p>
      )}
      {roster ? <RosterChips exclude={items} onPick={add} /> : null}
    </div>
  );
}
