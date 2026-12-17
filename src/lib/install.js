import { useSyncExternalStore } from 'react';

/**
 * "Telefona ekle" durumu. Chrome `beforeinstallprompt` olayını sayfa açılır açılmaz,
 * React kurulmadan atabildiği için main.jsx bu dosyayı en başta yükler.
 */
let prompt = null;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.navigator.standalone === true ||
  document.referrer.includes('android-app://');

export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    prompt = event;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    prompt = null;
    emit();
  });
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Yükleme penceresini açar; kullanıcı kabul ettiyse true döner. */
export async function promptInstall() {
  if (!prompt) return false;
  const current = prompt;
  prompt = null;
  current.prompt();
  const { outcome } = await current.userChoice;
  emit();
  return outcome === 'accepted';
}

/** 'prompt': tek dokunuşla yüklenir · 'manual': tarayıcı menüsünden eklenir · 'installed' */
export function useInstall() {
  const ready = useSyncExternalStore(subscribe, () => Boolean(prompt));
  if (isStandalone()) return 'installed';
  return ready ? 'prompt' : 'manual';
}
