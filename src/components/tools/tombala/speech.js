import { clipUrl } from '../../../lib/tombalaVoice';
import { unlockAudio } from '../party/useCountdown';

/**
 * Tombalanın sesi. Sayılar ve ödüller sunucuda üretilmiş doğal sesle okunur (bkz. server/ai/speak.js).
 * Kayıt gelmezse (bağlantı yok, kota dolu) masa sessiz kalmasın diye tarayıcının sesi okur.
 */
const buffers = new Map(); // anahtar → çözülmüş ses (ya da onu getiren söz)
let playing = null;
let turn = 0;

const canSynth = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
export const canSpeak = () => typeof window !== 'undefined' && (canSynth() || Boolean(window.AudioContext || window.webkitAudioContext));

function synth(text) {
  if (!canSynth() || !text) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'tr-TR';
  utterance.rate = 0.95;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith('tr'));
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
}

/** Kaydı önden indirir; top yerine oturduğunda beklemeden çalsın. */
export function prepareClip(key) {
  const ctx = unlockAudio();
  if (!ctx) return Promise.resolve(null);
  if (!buffers.has(key)) {
    const job = fetch(clipUrl(key))
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
      .then((bytes) => ctx.decodeAudioData(bytes))
      .catch(() => {
        // Yarım dakika sonra yeniden denenir; o arada aynı kayıt tekrar tekrar istenmez
        window.setTimeout(() => buffers.delete(key), 30000);
        return null;
      });
    buffers.set(key, job);
  }
  return Promise.resolve(buffers.get(key));
}

/** Kaydı çalar; kayıt yoksa fallback metnini tarayıcı okur. */
export async function sayClip(key, fallback) {
  const mine = ++turn;
  const ctx = unlockAudio();
  const buffer = await prepareClip(key);
  if (mine !== turn) return; // bu arada yeni bir anons geldi
  if (!ctx || !buffer) {
    synth(fallback);
    return;
  }
  stop();
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
  playing = source;
}

function stop() {
  try {
    playing?.stop();
  } catch {
    /* zaten bitmiş */
  }
  playing = null;
}

export function hush() {
  turn += 1;
  stop();
  if (canSynth()) window.speechSynthesis.cancel();
}
