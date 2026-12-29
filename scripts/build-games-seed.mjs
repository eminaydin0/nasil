/**
 * Yazılmış oyun kayıtlarını (supabase/seed/parts-<tarih>/*.json) tek tohum dosyasında birleştirir.
 * Dijital oyunların sistem gereksinimi, mağaza bağlantısı ve kapak adresi uydurulmaz:
 * PC/Konsol için Steam'in, mobil için App Store'un açık verisinden çekilir.
 *
 *   node scripts/build-games-seed.mjs supabase/seed/parts-2026-12-29 supabase/seed/games-2026-12-29.json
 *
 * Veritabanına YAZMAZ. Yazan betik: scripts/import-games-seed.mjs
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const [partsDir, outFile] = process.argv.slice(2);
if (!partsDir || !outFile) {
  console.error('Kullanım: node scripts/build-games-seed.mjs <parça klasörü> <çıktı.json>');
  process.exit(1);
}

const CATEGORIES = new Set(['Geleneksel Oyunlar', 'Kağıt Oyunları', 'Masa Oyunları', 'Kutu Oyunları', 'Zeka Oyunları', 'PC Oyunları', 'Konsol Oyunları', 'Mobil Oyunlar']);
const DIGITAL = new Set(['PC Oyunları', 'Konsol Oyunları', 'Mobil Oyunlar']);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const fold = (text) => String(text).replace(/[™®©]/g, '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();

async function getJson(url) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const res = await fetch(url, { headers: { 'User-Agent': 'games-seed-builder' } }).catch(() => null);
    if (res?.ok) return res.json();
    await sleep(2500 * (attempt + 1));
  }
  return null;
}

/** Yazım kurallarını bozan ya da eksik kayıtları yakalar. */
function problems(game) {
  const list = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(game.slug || '')) list.push('slug biçimi');
  if (!game.name) list.push('ad yok');
  if (!CATEGORIES.has(game.category)) list.push(`kategori: ${game.category}`);
  if (!['Kolay', 'Orta', 'Zor'].includes(game.difficulty)) list.push(`zorluk: ${game.difficulty}`);
  if (!game.players) list.push('oyuncu sayısı yok');
  if (!game.short_description || game.short_description.length < 60) list.push('kısa açıklama');
  if (!game.description || game.description.split(/\s+/).length < 60) list.push('açıklama kısa');
  if (!Array.isArray(game.rules) || game.rules.length < 5) list.push('kural sayısı');
  if (!Array.isArray(game.tips) || game.tips.length < 3) list.push('ipucu sayısı');
  if (!Array.isArray(game.faq) || game.faq.length < 3 || game.faq.some((f) => !f.question || !f.answer)) list.push('SSS');
  if (game.play_time_minutes != null && !Number.isInteger(game.play_time_minutes)) list.push('süre');
  if (DIGITAL.has(game.category) && (!Array.isArray(game.platforms) || !game.store_query)) list.push('platform / mağaza adı');
  const text = JSON.stringify(game);
  if (/—/.test(text)) list.push('uzun tire');
  if (/\p{Extended_Pictographic}/u.test(text)) list.push('emoji');
  return list;
}

const strip = (html) => String(html || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&reg;|&trade;|®|™/g, '').replace(/\s+/g, ' ').trim();

/** Steam'in gereksinim HTML'ini alanlara ayırır. */
function parseRequirements(html) {
  const out = { os: '', cpu: '', ram: '', gpu: '', storage: '', notes: '' };
  const map = [
    [/^OS/i, 'os'],
    [/^Processor/i, 'cpu'],
    [/^Memory/i, 'ram'],
    [/^Graphics/i, 'gpu'],
    [/^(Storage|Hard (Disk|Drive))/i, 'storage'],
  ];
  for (const item of String(html || '').split(/<li>/i).slice(1)) {
    const match = /<strong>([^<]*)<\/strong>(.*)/is.exec(item);
    if (!match) continue;
    const label = strip(match[1]).replace(/[:*\s]+$/, '');
    const value = strip(match[2]);
    const hit = map.find(([pattern]) => pattern.test(label));
    if (hit && value) out[hit[1]] = value;
  }
  out.ram = out.ram.replace(/\s*RAM$/i, '');
  out.storage = out.storage.replace(/\s*(of )?(available|free) (space|disk space|hard drive space).*$/i, '');
  return out;
}

/** Steam'in dil listesinden "Türkçe mi?" sorusunun cevabı. Yıldızlı dil, seslendirmesi de olan dildir. */
function turkishFaq(name, languages) {
  const turkish = String(languages || '').split(',').find((item) => /Turkish/i.test(item));
  const answer = !turkish
    ? 'Hayır. Steam mağaza sayfasındaki desteklenen diller arasında Türkçe yer almıyor.'
    : /\*/.test(turkish)
      ? 'Evet. Steam mağaza sayfasına göre oyunun Türkçe dil desteği var; Türkçe seslendirme de bulunuyor.'
      : 'Evet. Steam mağaza sayfasına göre oyunun Türkçe dil desteği var; destek arayüz ve altyazı düzeyindedir, seslendirme Türkçe değildir.';
  return { question: `${name} Türkçe mi?`, answer };
}

async function fromSteam(game) {
  const search = await getJson(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(game.store_query)}&cc=tr&l=english`);
  const items = (search?.items || []).filter((item) => item.type === 'app');
  const wanted = fold(game.store_query);
  const pick = items.find((item) => fold(item.name) === wanted) || items.find((item) => fold(item.name).startsWith(wanted));
  if (!pick) return { error: `Steam'de bulunamadı (adaylar: ${items.slice(0, 3).map((i) => i.name).join(' | ') || 'yok'})` };
  await sleep(1600);
  const details = (await getJson(`https://store.steampowered.com/api/appdetails?appids=${pick.id}&cc=tr&l=english`))?.[pick.id]?.data;
  if (!details) return { error: `Steam ayrıntısı alınamadı (${pick.id})` };
  const minimum = parseRequirements(details.pc_requirements?.minimum);
  const recommended = parseRequirements(details.pc_requirements?.recommended);
  const console = game.category === 'Konsol Oyunları';
  if (console) minimum.notes = 'PC (Steam) sürümü içindir; konsolda ek donanım gerekmez.';
  const size = recommended.storage || minimum.storage;
  return {
    matched: `${details.name} (${pick.id})`,
    cover: { url: details.header_image, file: `${game.slug}-steam.jpg` },
    digital_info: {
      platforms: game.platforms,
      downloads: [{ label: 'Steam', url: `https://store.steampowered.com/app/${pick.id}/` }],
      fileSize: size ? `~${size}${console ? ' (PC)' : ''}` : '',
      requirements: { minimum, recommended },
    },
    faq: turkishFaq(game.name, details.supported_languages),
  };
}

async function fromAppStore(game) {
  const search = await getJson(`https://itunes.apple.com/search?term=${encodeURIComponent(game.store_query)}&entity=software&country=tr&limit=25`);
  const wanted = fold(game.store_query);
  const results = search?.results || [];
  const pick = results.find((r) => fold(r.trackName) === wanted) || results.find((r) => fold(r.trackName).startsWith(wanted));
  if (!pick) return { error: `App Store'da bulunamadı (adaylar: ${results.slice(0, 3).map((r) => r.trackName).join(' | ') || 'yok'})` };
  const gb = Number(pick.fileSizeBytes) / 1024 ** 3;
  const size = gb >= 1 ? `${gb.toFixed(1).replace('.', ',')} GB` : `${Math.round(gb * 1024)} MB`;
  const downloads = [{ label: 'App Store', url: pick.trackViewUrl.replace(/\?.*$/, '') }];
  if (game.platforms.includes('Android')) downloads.push({ label: 'Google Play', url: `https://play.google.com/store/search?q=${encodeURIComponent(game.store_query)}&c=apps` });
  return {
    matched: `${pick.trackName} / ${pick.sellerName}`,
    cover: { url: pick.artworkUrl512.replace(/\/512x512bb\./, '/1024x1024bb.'), file: `${game.slug}-appstore.jpg` },
    digital_info: {
      platforms: game.platforms,
      downloads,
      fileSize: `~${size} (iOS)`,
      requirements: {
        minimum: { os: `iOS ${pick.minimumOsVersion} ve üzeri`, cpu: '', ram: '', gpu: '', storage: size, notes: 'App Store verisidir; Android gereksinimi cihaza göre değişir.' },
        recommended: { os: '', cpu: '', ram: '', gpu: '', storage: '', notes: '' },
      },
    },
  };
}

const rows = [];
const report = { bad: [], unmatched: [], duplicate: [] };
const seen = new Set();

for (const file of readdirSync(partsDir).filter((name) => name.endsWith('.json')).sort()) {
  const games = JSON.parse(readFileSync(join(partsDir, file), 'utf8'));
  for (const game of games) {
    const found = problems(game);
    if (found.length) report.bad.push(`${file} · ${game.slug || game.name}: ${found.join(', ')}`);
    if (seen.has(game.slug)) {
      report.duplicate.push(game.slug);
      continue;
    }
    seen.add(game.slug);
    const { platforms, store_query: storeQuery, ...row } = game;
    row.image = ''; // kapak yoksa site üretilen kapağı gösterir (bkz. lib/coverImage.js)
    row.digital_info = null;
    if (DIGITAL.has(game.category) && storeQuery) {
      const store = game.category === 'Mobil Oyunlar' ? await fromAppStore(game) : await fromSteam(game);
      if (store.error) report.unmatched.push(`${game.slug}: ${store.error}`);
      else {
        row.digital_info = store.digital_info;
        row._cover = store.cover;
        if (store.faq && !row.faq.some((f) => /Türkçe/i.test(f.question))) row.faq = [...row.faq, store.faq];
        console.log(`${game.slug.padEnd(34)} ← ${store.matched}`);
      }
      await sleep(1600);
    }
    rows.push(row);
  }
}

// Sitede zaten olan oyunlar tohuma girmez (yalnızca okur)
const existingFile = process.env.EXISTING;
if (existingFile && existsSync(existingFile)) {
  const existing = JSON.parse(readFileSync(existingFile, 'utf8'));
  const slugs = new Set(existing.map((g) => g.slug));
  const names = new Set(existing.map((g) => fold(g.name)));
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    if (slugs.has(rows[i].slug) || names.has(fold(rows[i].name))) {
      report.duplicate.push(`${rows[i].slug} (sitede var)`);
      rows.splice(i, 1);
    }
  }
}

writeFileSync(outFile, `${JSON.stringify(rows, null, 2)}\n`);
console.log(`\n${rows.length} oyun yazıldı → ${outFile}`);
for (const [title, list] of [['Biçim sorunu', report.bad], ['Mağazada eşleşmeyen', report.unmatched], ['Yinelenen / zaten var', report.duplicate]]) {
  if (list.length) console.log(`\n${title} (${list.length}):\n  ${list.join('\n  ')}`);
}
