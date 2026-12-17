/**
 * Canlı sitemap'lerdeki tüm adresleri IndexNow'a toplu gönderir.
 *   npm run indexnow            → gönder
 *   npm run indexnow -- --dry   → yalnız adresleri listele
 * Deploy bittikten sonra çalıştırılır; anahtar dosyası canlıda yoksa durur.
 */
import { INDEXNOW_KEY, ownUrls, submitToIndexNow } from '../server/indexNow.js';

const SITE_URL = 'https://kuraline.xyz';

async function getText(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`${url} → ${response.status}`);
  return response.text();
}

function readLocs(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim().replace(/&amp;/g, '&'));
}

async function main() {
  const sitemaps = readLocs(await getText(`${SITE_URL}/sitemap.xml`));
  const urls = ownUrls((await Promise.all(sitemaps.map(getText))).flatMap(readLocs));
  console.log(`${urls.length} adres bulundu (${sitemaps.length} sitemap)`);

  if (process.argv.includes('--dry')) {
    console.log(urls.join('\n'));
    return;
  }

  const liveKey = (await getText(`${SITE_URL}/${INDEXNOW_KEY}.txt`)).trim();
  if (liveKey !== INDEXNOW_KEY) throw new Error('Canlıdaki anahtar dosyası eşleşmiyor; önce deploy et.');

  const results = await submitToIndexNow(urls);
  results.forEach((r) => console.log(`${r.ok ? '✅' : '❌'} ${r.endpoint} → ${r.status} ${r.detail || ''}`));
  if (!results.some((r) => r.ok)) process.exitCode = 1;
}

main().catch((err) => {
  console.error('❌ IndexNow:', err.message);
  process.exit(1);
});
