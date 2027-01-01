import { useEffect, useState } from 'react';
import { readStored, writeStored } from '../tools/ui/storage.js';
import { THEMES } from './three/themes';

const PREFS_KEY = 'kuraline_satranc_gorunum_v1';
export type Prefs = { theme: string; flat: boolean; top: boolean; teach: boolean };
const DEFAULTS: Prefs = { theme: 'ahsap', flat: false, top: false, teach: true };

/** Görünüm ayarları cihazda kalır: takım, düz tahta, kamera, öğretmen */
export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const saved = { ...DEFAULTS, ...readStored(PREFS_KEY, {}) };
    return saved.theme in THEMES ? saved : DEFAULTS;
  });
  useEffect(() => writeStored(PREFS_KEY, prefs), [prefs]);
  return [prefs, (patch: Partial<Prefs>) => setPrefs((p) => ({ ...p, ...patch }))] as const;
}
