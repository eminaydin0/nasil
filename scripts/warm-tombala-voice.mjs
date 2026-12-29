/**
 * Tombalanın 93 ses kaydını (1-90 ve üç ödül) bir kez isteyip CDN önbelleğine yerleştirir.
 * Yayına aldıktan sonra bir kez çalıştır: node scripts/warm-tombala-voice.mjs
 * İsteğe bağlı: SITE=https://kuraline.xyz  WAIT_MS=4000 (kota düşükse artır)
 */
import { allClips, clipUrl } from '../src/lib/tombalaVoice.js';

const site = (process.env.SITE || 'https://kuraline.xyz').replace(/\/$/, '');
const wait = Number(process.env.WAIT_MS) || 4000;
let failed = 0;

for (const key of allClips()) {
  const started = Date.now();
  const res = await fetch(site + clipUrl(key)).catch((err) => ({ ok: false, status: err.message }));
  const cached = res.headers?.get('x-vercel-cache') === 'HIT';
  if (res.ok) await res.arrayBuffer();
  else failed += 1;
  console.log(`${key.padEnd(4)} ${res.ok ? (cached ? 'hazır' : 'üretildi') : `HATA ${res.status}`} (${Date.now() - started} ms)`);
  if (res.status === 429) {
    console.log('Kota doldu. Biraz sonra yeniden çalıştır; hazır olanlar tekrar üretilmez.');
    break;
  }
  if (!cached) await new Promise((resolve) => setTimeout(resolve, wait));
}
console.log(failed ? `${failed} kayıt alınamadı.` : 'Bütün kayıtlar hazır.');
