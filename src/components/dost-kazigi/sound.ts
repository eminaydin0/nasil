/**
 * Oyun sesleri: gerçek kart kayıtları (sounds/KAYNAK.txt). İlk dokunuşta yüklenir; ayar cihazda saklanır.
 * createSounds aynı yöntemi başka kayıtlarla kurar (satranç); açık/kapalı ayarı bütün oyunlarda ortaktır.
 * Aynı sesin birkaç kaydı varsa her seferinde biri çalar, masa tekdüze ses vermez.
 */
import { readStored, writeStored } from '../tools/ui/storage.js';

const KEY = 'kuraline_dost_ses_v1';
const FILES = import.meta.glob<string>('./sounds/*.m4a', { eager: true, query: '?url', import: 'default' });

// ses: [dosya adının başı, ses düzeyi, en çok kaç saniye çalar]
const SOUNDS = {
  land: ['card-place', 0.9, 0.2], // kart yığına iner: tek, kısa bir "tak"
  slam: ['card-shove', 1, 0.36], // büyük kazık masaya çarpar
  deal: ['card-fan', 0.7, 2], // yeniden dağıtım
  shuffle: ['card-shuffle', 0.55, 4], // tur başı
  round: ['chips-stack', 0.7, 1], // tur bitti
  win: ['chips-handle', 0.9, 1], // maç bitti
} as const;
export type Sound = keyof typeof SOUNDS;
type Recipe = readonly [name: string, volume: number, max: number];
/** Kayıt ve sesin başladığı an: dosyaların başındaki boşluk atlanır, ses kartla aynı anda duyulur. */
type Take = { buffer: AudioBuffer; from: number };

let muted: boolean = readStored(KEY, false) === true;
const unlockers = new Set<() => void>();

function onset(buffer: AudioBuffer) {
  const data = buffer.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < data.length; i += 1) peak = Math.max(peak, Math.abs(data[i]));
  const first = data.findIndex((v) => Math.abs(v) > peak * 0.1);
  return Math.max(0, first / buffer.sampleRate - 0.004);
}

export const isMuted = () => muted;
export function setMuted(next: boolean) {
  muted = next;
  writeStored(KEY, next);
  if (!next) unlockers.forEach((open) => open());
}

export function createSounds<S extends string>(files: Record<string, string>, sounds: Record<S, Recipe>) {
  let ctx: AudioContext | null = null;
  let loading = false;
  const takes = new Map<string, Take[]>();

  async function load(c: AudioContext) {
    await Promise.all(
      Object.entries(files).map(async ([path, url]) => {
        try {
          const data = await (await fetch(url)).arrayBuffer();
          const buffer = await new Promise<AudioBuffer>((resolve, reject) => void c.decodeAudioData(data, resolve, reject)?.catch(reject));
          const name = path.slice(path.lastIndexOf('/') + 1).replace(/(-\d+)?\.m4a$/, '');
          takes.set(name, [...(takes.get(name) ?? []), { buffer, from: onset(buffer) }]);
        } catch {
          /* bu ses çalmaz, oyun sürer */
        }
      })
    );
  }

  /** Tarayıcı sesi ancak kullanıcı dokununca açar; her dokunuşta çağrılır. */
  function unlock() {
    if (muted || typeof window === 'undefined') return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx ??= new Ctor();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (!loading) {
      loading = true;
      void load(ctx);
    }
  }

  function play(sound: S, retry = false) {
    const [name, volume, max] = sounds[sound];
    const list = takes.get(name);
    if (muted || !ctx) return;
    // İlk dokunuşta kayıtlar henüz yükleniyor ya da ses yeni açılıyor olabilir: kısa bir süre sonra bir kez daha dener
    if (ctx.state !== 'running' || !list?.length) {
      if (!retry) window.setTimeout(() => play(sound, true), 250);
      return;
    }
    const { buffer, from } = list[Math.floor(Math.random() * list.length)];
    const length = Math.min(max, buffer.duration - from);
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = 0.96 + Math.random() * 0.08;
    // Sonu kesik bitmesin: son 60 ms'de söner
    gain.gain.setValueAtTime(volume, now + Math.max(0, length - 0.06));
    gain.gain.linearRampToValueAtTime(0.0001, now + length);
    source.connect(gain).connect(ctx.destination);
    source.start(now, from, length);
  }

  unlockers.add(unlock);
  return { unlock, play };
}

export const { unlock, play } = createSounds<Sound>(FILES, SOUNDS);
