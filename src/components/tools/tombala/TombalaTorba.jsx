import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Shuffle, Undo2, Volume2, VolumeX } from 'lucide-react';
import { tool } from '../toolStyles';
import { drawNumber, remainingNumbers, sanitizeDrawn, TOMBALA_MAX } from '../../../lib/tombala';
import { readStored, writeStored } from './storage';

const STORAGE_KEY = 'kuraline_tombala_torba_v1';
const INTERVALS = [3, 5, 8, 12];
const ROLL_TICKS = 12;
const BOARD = Array.from({ length: TOMBALA_MAX }, (_, i) => i + 1);

function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function speakNumber(n) {
  if (!canSpeak()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(String(n));
  utterance.lang = 'tr-TR';
  utterance.rate = 0.95;
  const voice = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith('tr'));
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
}

function isTypingTarget(target) {
  const tag = target?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || target?.isContentEditable;
}

export default function TombalaTorba() {
  const [drawn, setDrawn] = useState(() => sanitizeDrawn(readStored(STORAGE_KEY, {}).drawn));
  const [voice, setVoice] = useState(() => readStored(STORAGE_KEY, {}).voice !== false);
  const [rollingValue, setRollingValue] = useState(null);
  const [auto, setAuto] = useState(false);
  const [intervalSec, setIntervalSec] = useState(5);
  const timersRef = useRef([]);
  const drawnRef = useRef(drawn);
  const voiceRef = useRef(voice);

  const rolling = rollingValue !== null;
  const left = TOMBALA_MAX - drawn.length;
  const last = drawn[drawn.length - 1] ?? null;
  const previous = drawn.slice(-6, -1).reverse();
  // Torba boşalınca otomatik çekiliş kendiliğinden durur.
  const autoActive = auto && left > 0;

  useEffect(() => {
    drawnRef.current = drawn;
    voiceRef.current = voice;
    writeStored(STORAGE_KEY, { drawn, voice });
  }, [drawn, voice]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(
    () => () => {
      clearTimers();
      if (canSpeak()) window.speechSynthesis.cancel();
    },
    [clearTimers]
  );

  const draw = useCallback(() => {
    if (timersRef.current.length > 0) return;
    const current = drawnRef.current;
    const next = drawNumber(current);
    if (next === null) return;

    const pool = remainingNumbers(current);
    for (let tick = 0; tick < ROLL_TICKS; tick += 1) {
      const id = window.setTimeout(() => {
        setRollingValue(pool[Math.floor(Math.random() * pool.length)]);
      }, tick * 55);
      timersRef.current.push(id);
    }
    const doneId = window.setTimeout(() => {
      timersRef.current = [];
      setRollingValue(null);
      setDrawn((prev) => (prev.includes(next) ? prev : [...prev, next]));
      if (voiceRef.current) speakNumber(next);
    }, ROLL_TICKS * 55 + 80);
    timersRef.current.push(doneId);
  }, []);

  // Otomatik çekiliş: her çekilişten sonra bir sonrakini planlar.
  useEffect(() => {
    if (!autoActive || rolling) return undefined;
    const id = window.setTimeout(draw, intervalSec * 1000);
    return () => window.clearTimeout(id);
  }, [autoActive, rolling, intervalSec, draw]);

  // Boşluk / Enter ile çek (masada ekran başındaki kişi için).
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      draw();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [draw]);

  const undo = () => {
    if (rolling || drawn.length === 0) return;
    setAuto(false);
    setDrawn((prev) => prev.slice(0, -1));
  };

  const reset = () => {
    if (drawn.length > 0 && !window.confirm('Yeni oyun başlasın mı? Çekilen sayılar silinir.')) return;
    clearTimers();
    setRollingValue(null);
    setAuto(false);
    setDrawn([]);
    if (canSpeak()) window.speechSynthesis.cancel();
  };

  const shown = rolling ? rollingValue : last;

  return (
    <div className="tombala-torba">
      <div className="tombala-torba-main">
        <div className={`tombala-ball${rolling ? ' tombala-ball--rolling' : ''}${shown === null ? ' tombala-ball--idle' : ''}`}>
          <span className="tombala-ball-label">{rolling ? 'Torba dönüyor' : last === null ? 'Torba hazır' : 'Çekilen sayı'}</span>
          <span className="tombala-ball-number" aria-live="polite" aria-atomic="true">
            {shown ?? '—'}
          </span>
        </div>

        <p className="tombala-torba-count">
          <strong>{drawn.length}</strong> / {TOMBALA_MAX} çekildi · torbada {left} sayı
        </p>

        {previous.length > 0 ? (
          <div className="tombala-recent" aria-label="Önceki sayılar">
            {previous.map((n) => (
              <span key={n} className="tombala-recent-item">
                {n}
              </span>
            ))}
          </div>
        ) : null}

        <button
          type="button"
          onClick={draw}
          disabled={rolling || left === 0}
          className={`${tool.primaryBtn} tombala-draw-btn`}
        >
          <Shuffle size={18} aria-hidden />
          {left === 0 ? 'Torba boşaldı' : 'Sayı çek'}
        </button>
        <p className="tombala-hint">Klavyede boşluk tuşu da sayı çeker.</p>

        <div className="tombala-controls">
          <button
            type="button"
            className={`tombala-chip${autoActive ? ' tombala-chip--on' : ''}`}
            onClick={() => setAuto(!autoActive)}
            disabled={left === 0}
            aria-pressed={autoActive}
          >
            {autoActive ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
            {autoActive ? 'Otomatiği durdur' : 'Otomatik çek'}
          </button>
          <label className="tombala-select">
            <span className="sr-only">Otomatik çekiliş aralığı</span>
            <select value={intervalSec} onChange={(e) => setIntervalSec(Number(e.target.value))}>
              {INTERVALS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec} saniyede bir
                </option>
              ))}
            </select>
          </label>
          {canSpeak() ? (
            <button
              type="button"
              className={`tombala-chip${voice ? ' tombala-chip--on' : ''}`}
              onClick={() => setVoice((value) => !value)}
              aria-pressed={voice}
            >
              {voice ? <Volume2 size={15} aria-hidden /> : <VolumeX size={15} aria-hidden />}
              Sesli oku
            </button>
          ) : null}
          <button type="button" className="tombala-chip" onClick={undo} disabled={rolling || drawn.length === 0}>
            <Undo2 size={15} aria-hidden />
            Geri al
          </button>
          <button type="button" className="tombala-chip" onClick={reset}>
            <RotateCcw size={15} aria-hidden />
            Yeni oyun
          </button>
        </div>
      </div>

      <div className="tombala-board-wrap">
        <p className={tool.label}>Çekilen sayılar tahtası</p>
        <div className="tombala-board">
          {BOARD.map((n) => {
            const isDrawn = drawn.includes(n);
            return (
              <span
                key={n}
                className={`tombala-board-cell${isDrawn ? ' tombala-board-cell--drawn' : ''}${
                  n === last && !rolling ? ' tombala-board-cell--last' : ''
                }`}
                aria-label={`${n}${isDrawn ? ', çekildi' : ''}`}
              >
                {n}
              </span>
            );
          })}
        </div>
        <p className="tombala-hint">Çinko iddiasında oyuncunun kartını bu tahtayla karşılaştır.</p>
      </div>
    </div>
  );
}
