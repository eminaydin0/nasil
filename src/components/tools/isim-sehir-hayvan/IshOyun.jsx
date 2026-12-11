import { useCallback, useEffect, useRef, useState } from 'react';
import { Hand, Plus, RotateCcw, Shuffle, X } from 'lucide-react';
import { tool } from '../toolStyles';
import {
  ALPHABET,
  DURATIONS,
  EXTRA_CATEGORIES,
  MAX_CATEGORIES,
  addCategory,
  drawLetter,
} from '../../../lib/isimSehirHayvan';
import { unlockAudio } from '../party/useCountdown';
import TimerRing from '../party/TimerRing';

const ROLL_TICKS = 14;

export default function IshOyun({ game, patch, timer, stopped, setStopped, onGoScores }) {
  const { categories, excluded, used, noRepeat, autoStart, duration } = game;
  const [rolling, setRolling] = useState(null);
  const [newCategory, setNewCategory] = useState('');
  const timersRef = useRef([]);

  const current = used[used.length - 1] ?? null;
  const shown = rolling ?? current;
  const nextPossible = drawLetter({ excluded, used, noRepeat }, () => 0) !== null;

  useEffect(
    () => () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    },
    []
  );

  const draw = useCallback(() => {
    if (timersRef.current.length > 0) return;
    const letter = drawLetter({ excluded, used, noRepeat });
    if (!letter) return;
    unlockAudio();
    timer.reset();
    setStopped(false);
    const pool = ALPHABET.filter((l) => !excluded.includes(l));
    for (let tick = 0; tick < ROLL_TICKS; tick += 1) {
      timersRef.current.push(
        window.setTimeout(() => setRolling(pool[Math.floor(Math.random() * pool.length)]), tick * 50)
      );
    }
    timersRef.current.push(
      window.setTimeout(() => {
        timersRef.current = [];
        setRolling(null);
        patch((prev) => ({
          used: [...prev.used, letter],
          rounds: [...prev.rounds, { letter, scores: {} }],
        }));
        if (autoStart) timer.start(duration);
      }, ROLL_TICKS * 50 + 60)
    );
  }, [excluded, used, noRepeat, autoStart, duration, patch, timer, setStopped]);

  const stopNow = () => {
    timer.stop();
    setStopped(true);
  };

  const toggleLetter = (letter) => {
    patch((prev) => ({
      excluded: prev.excluded.includes(letter)
        ? prev.excluded.filter((l) => l !== letter)
        : [...prev.excluded, letter],
    }));
  };

  const resetLetters = () => {
    timer.reset();
    setStopped(false);
    patch({ used: [] });
  };

  const removeCategory = (name) => {
    if (categories.length <= 1) return;
    patch({ categories: categories.filter((c) => c !== name) });
  };

  const submitCategory = (event) => {
    event.preventDefault();
    patch({ categories: addCategory(categories, newCategory) });
    setNewCategory('');
  };

  const suggestions = EXTRA_CATEGORIES.filter((c) => !categories.includes(c));
  const showTimer = timer.running || timer.total > 0;

  return (
    <div className="ish-game">
      <div className="ish-stage">
        <div className={`ish-letter${rolling ? ' ish-letter--rolling' : ''}${shown ? '' : ' ish-letter--idle'}`}>
          <span className="ish-letter-label">{rolling ? 'Harf dönüyor' : current ? 'Bu turun harfi' : 'Harf bekleniyor'}</span>
          <span className="ish-letter-value" aria-live="polite">
            {shown ?? '?'}
          </span>
        </div>

        {showTimer ? (
          <div className="ish-timer-row">
            <TimerRing left={timer.left} total={timer.total} label={timer.running ? 'kalan' : 'süre'} />
          </div>
        ) : null}

        {stopped ? (
          <div className="ish-stop-banner" role="alert">
            <Hand size={22} aria-hidden />
            STOP! Kalemler bırakılsın.
          </div>
        ) : null}

        <div className="ish-actions">
          <button type="button" onClick={draw} disabled={Boolean(rolling) || !nextPossible} className={tool.primaryBtn}>
            <Shuffle size={18} aria-hidden />
            {nextPossible ? (current ? 'Yeni harf çek' : 'Harf çek') : 'Harfler bitti'}
          </button>
          {timer.running ? (
            <button type="button" onClick={stopNow} className="ish-stop-btn">
              <Hand size={18} aria-hidden />
              Stop! Bitirdim
            </button>
          ) : current && !autoStart ? (
            <button type="button" onClick={() => timer.start(duration)} className={tool.secondaryBtn}>
              Süreyi başlat
            </button>
          ) : null}
        </div>

        {current ? (
          <p className="tombala-hint">
            Tur bitince puanları{' '}
            <button type="button" className="ish-link" onClick={onGoScores}>
              puan tablosuna
            </button>{' '}
            yaz.
          </p>
        ) : (
          <p className="tombala-hint">Herkes kâğıdını hazırlasın, sonra harfi çek.</p>
        )}

        <div className="ish-categories-live" aria-label="Bu turun kategorileri">
          {categories.map((c) => (
            <span key={c} className="ish-cat-pill">
              {current ? `${c}: ${current}…` : c}
            </span>
          ))}
        </div>
      </div>

      <div className="ish-settings">
        <section>
          <p className={tool.label}>Süre</p>
          <div className="ish-segment">
            {DURATIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                className={`ish-segment-btn${duration === sec ? ' ish-segment-btn--on' : ''}`}
                aria-pressed={duration === sec}
                onClick={() => patch({ duration: sec })}
              >
                {sec < 120 ? `${sec} sn` : `${sec / 60} dk`}
              </button>
            ))}
          </div>
          <label className="ish-check">
            <input type="checkbox" checked={autoStart} onChange={(e) => patch({ autoStart: e.target.checked })} />
            Harf çıkınca süre kendiliğinden başlasın
          </label>
          <label className="ish-check">
            <input type="checkbox" checked={noRepeat} onChange={(e) => patch({ noRepeat: e.target.checked })} />
            Çıkan harf bir daha çıkmasın
          </label>
        </section>

        <section>
          <p className={tool.label}>Kategoriler ({categories.length}/{MAX_CATEGORIES})</p>
          <div className="ish-chip-row">
            {categories.map((c) => (
              <span key={c} className="ish-chip ish-chip--on">
                {c}
                {categories.length > 1 ? (
                  <button type="button" onClick={() => removeCategory(c)} aria-label={`${c} kategorisini çıkar`}>
                    <X size={13} aria-hidden />
                  </button>
                ) : null}
              </span>
            ))}
          </div>
          {categories.length < MAX_CATEGORIES ? (
            <>
              <div className="ish-chip-row ish-chip-row--suggest">
                {suggestions.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="ish-chip"
                    onClick={() => patch({ categories: addCategory(categories, c) })}
                  >
                    <Plus size={13} aria-hidden />
                    {c}
                  </button>
                ))}
              </div>
              <form className="ish-add" onSubmit={submitCategory}>
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  maxLength={24}
                  placeholder="Kendi kategorin (örn. Futbolcu)"
                  className={tool.input}
                  aria-label="Yeni kategori"
                />
                <button type="submit" className={tool.secondaryBtn} disabled={!newCategory.trim()}>
                  Ekle
                </button>
              </form>
            </>
          ) : null}
        </section>

        <section>
          <div className="ish-section-head">
            <p className={tool.label}>Harfler · dokunarak aç/kapat</p>
            {used.length > 0 ? (
              <button type="button" className="ish-link" onClick={resetLetters}>
                <RotateCcw size={12} aria-hidden /> Çıkanları sıfırla
              </button>
            ) : null}
          </div>
          <div className="ish-letters">
            {ALPHABET.map((letter) => {
              const off = excluded.includes(letter);
              const done = used.includes(letter);
              return (
                <button
                  key={letter}
                  type="button"
                  className={`ish-letter-chip${off ? ' ish-letter-chip--off' : ''}${done ? ' ish-letter-chip--used' : ''}`}
                  aria-pressed={!off}
                  aria-label={`${letter}${off ? ', kapalı' : ''}${done ? ', çıktı' : ''}`}
                  onClick={() => toggleLetter(letter)}
                >
                  {letter}
                </button>
              );
            })}
          </div>
          <p className="tombala-hint ish-hint-left">Üstü çizili harfler bu oyunda çıktı. Gri olanlar hiç çıkmaz.</p>
        </section>
      </div>
    </div>
  );
}
