import { useCallback, useEffect, useRef, useState } from 'react';

let audioCtx = null;

/** Tarayıcı ses bağlamı — yalnızca kullanıcı dokunuşundan sonra açılır (iOS kuralı). */
export function unlockAudio() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

/** Kısa bip dizisi. pattern: [[frekans, süreMs], …] */
export function playBeeps(pattern = [[880, 160], [880, 160], [1320, 420]]) {
  const ctx = audioCtx;
  if (!ctx) return;
  let t = ctx.currentTime + 0.02;
  for (const [freq, ms] of pattern) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.28, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + ms / 1000 + 0.02);
    t += ms / 1000 + 0.08;
  }
}

export function vibrate(pattern) {
  if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern);
}

/**
 * Geri sayım. start(saniye) kullanıcı tıklamasından çağrılmalı (ses kilidi açılır).
 * Süre bitince onFinish bir kez çağrılır, bip çalar ve telefon titrer.
 */
export function useCountdown({ onFinish, sound = true } = {}) {
  const [total, setTotal] = useState(0);
  const [left, setLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const endRef = useRef(0);
  const onFinishRef = useRef(onFinish);
  const soundRef = useRef(sound);

  useEffect(() => {
    onFinishRef.current = onFinish;
    soundRef.current = sound;
  }, [onFinish, sound]);

  useEffect(() => {
    if (!running) return undefined;
    const tick = () => {
      const ms = Math.max(0, endRef.current - Date.now());
      setLeft(Math.ceil(ms / 1000));
      if (ms <= 0) {
        setRunning(false);
        if (soundRef.current) playBeeps();
        vibrate([200, 80, 200, 80, 400]);
        onFinishRef.current?.();
      }
    };
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [running]);

  const start = useCallback((seconds) => {
    unlockAudio();
    endRef.current = Date.now() + seconds * 1000;
    setTotal(seconds);
    setLeft(seconds);
    setRunning(true);
  }, []);

  const stop = useCallback(() => {
    setRunning(false);
  }, []);

  const reset = useCallback(() => {
    setRunning(false);
    setLeft(0);
    setTotal(0);
  }, []);

  return { total, left, running, start, stop, reset };
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
