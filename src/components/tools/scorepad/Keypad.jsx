import { useEffect, useRef } from 'react';
import { Delete, Trash2 } from 'lucide-react';
import css from './Yazboz.module.css';

/** Kâğıda yazan tuşlar. Telefon klavyesi açılmaz; bilgisayarda gerçek klavye de çalışır. */
export default function Keypad({ who, next, presets, value, canSave, onKey, onPreset, onNext, onSave, onDelete, onClose }) {
  const live = useRef(null);
  useEffect(() => {
    live.current = { onKey, onNext, onSave, onClose, next, canSave };
  });
  useEffect(() => {
    const listen = (event) => {
      const now = live.current;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^\d$/.test(event.key)) now.onKey(event.key);
      else if (event.key === '-') now.onKey('sign');
      else if (event.key === 'Backspace') now.onKey('back');
      else if (event.key === 'Escape') now.onClose();
      else if (event.key === 'Enter' && !event.repeat) {
        if (now.next) now.onNext();
        else if (now.canSave) now.onSave();
      } else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const key = (label, id, aria) => (
    <button key={id} type="button" className={css.key} onClick={() => onKey(id)} aria-label={aria}>
      {label}
    </button>
  );
  return (
    <div className={css.keypad} role="group" aria-label={`${who} için puan`}>
      <p role="status">
        <b>{who}</b> kaç yazdı?
      </p>
      {presets ? (
        <div className={css.presets}>
          {presets.map((preset) => (
            <button key={preset.label} type="button" aria-pressed={value === String(preset.value)} onClick={() => onPreset(preset.value)}>
              {preset.label}
              <b>{preset.value > 0 ? preset.value : `−${-preset.value}`}</b>
            </button>
          ))}
        </div>
      ) : null}
      <div className={css.keys}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => key(n, String(n)))}
        {key('±', 'sign', 'Artı eksi değiştir')}
        {key(0, '0')}
        {key(<Delete size={22} aria-hidden />, 'back', 'Sil')}
      </div>
      <div className={css.side}>
        <button type="button" className={css.quiet} onClick={onClose}>
          Vazgeç
        </button>
        {onDelete ? (
          <button type="button" className={css.quiet} onClick={onDelete}>
            <Trash2 size={16} aria-hidden />
            Satırı sil
          </button>
        ) : null}
        {next ? (
          <button type="button" className={css.go} onClick={onNext}>
            Sıradaki
            <small>{next}</small>
          </button>
        ) : null}
        <button type="button" className={next ? css.quiet : css.go} disabled={!canSave} onClick={onSave}>
          Kaydet
        </button>
      </div>
    </div>
  );
}
