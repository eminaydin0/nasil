import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { displayName } from '../../../lib/scorepad';
import { Sheet } from '../ui/kit';
import { tint } from '../ui/tint';

/** Bir elin puanlarını yazma ve düzeltme penceresi. */
export default function ScoreSheet({ pad, title, initial, presets, onSave, onDelete, onClose }) {
  const [values, setValues] = useState(() => pad.names.map((_, i) => (initial ? String(initial[i] ?? 0) : '')));
  const set = (index, value) => setValues((list) => list.map((v, i) => (i === index ? value : v)));

  const onType = (index, raw) => {
    const negative = raw.trim().startsWith('-');
    const digits = raw.replace(/\D/g, '').slice(0, 6);
    set(index, `${negative ? '-' : ''}${digits}`);
  };
  // Telefonun sayı klavyesinde eksi tuşu yok
  const flip = (index) => set(index, values[index].startsWith('-') ? values[index].slice(1) : `-${values[index]}`);
  const filled = values.some((v) => v !== '' && v !== '-');

  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <>
          {onDelete ? (
            <button type="button" className="tk-btn tk-btn--quiet" onClick={onDelete}>
              <Trash2 size={17} aria-hidden />
              Sil
            </button>
          ) : null}
          <button type="submit" form="tk-score-form" className="tk-btn tk-btn--main" disabled={!filled}>
            Kaydet
          </button>
        </>
      }
    >
      <form
        id="tk-score-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (filled) onSave(values.map(Number).map((n) => (Number.isFinite(n) ? n : 0)));
        }}
      >
        {pad.names.map((_, i) => (
          <div className="tk-entry" key={i}>
            <div className="tk-entry-top">
              <span className="tk-entry-name">
                <span className="tk-dot" style={tint(i)} aria-hidden />
                <span>{displayName(pad, i)}</span>
              </span>
              <button type="button" className="tk-iconbtn" onClick={() => flip(i)} aria-label={`${displayName(pad, i)}: artı/eksi değiştir`}>
                ±
              </button>
              <input
                className="tk-input tk-input--num"
                inputMode="numeric"
                value={values[i]}
                onChange={(event) => onType(i, event.target.value)}
                onFocus={(event) => event.target.select()}
                placeholder="0"
                aria-label={`${displayName(pad, i)} puanı`}
              />
            </div>
            {presets ? (
              <div className="tk-chips">
                {presets.map((preset) => {
                  const on = values[i] === String(preset.value);
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      className={`tk-chip${on ? ' tk-chip--on' : ''}`}
                      aria-pressed={on}
                      onClick={() => set(i, on ? '' : String(preset.value))}
                    >
                      {preset.label} {preset.value > 0 ? `+${preset.value}` : `−${-preset.value}`}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        ))}
      </form>
    </Sheet>
  );
}
