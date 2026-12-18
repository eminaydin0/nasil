/**
 * GeoNames şehir verisini İsim Şehir sözlüğüne bir kez aktarır. Oyun hiçbir zaman GeoNames'e istek atmaz.
 *
 *   npm run import:geonames            indir (yoksa) → supabase/seed/words/sehir.geonames.csv
 *   npm run import:geonames -- --refresh   dosyaları yeniden indir
 *   npm run import:geonames -- --min-pop 50000
 * Ardından: npm run build:words → seed SQL'ini Supabase'de çalıştır.
 *
 * Kaynak: https://www.geonames.org — CC BY 4.0 (sitede atıf gerekir, İsim Şehir ayarlarında var).
 * İndirilenler .cache/geonames/ altında durur (git'e girmez). alternateNamesV2.zip ~200 MB; açılmadan akışla okunur.
 */
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { foldWord, normalizeWord } from '../supabase/functions/_shared/wordRules.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cache = join(root, '.cache/geonames');
const wordsDir = join(root, 'supabase/seed/words');
const outFile = join(wordsDir, 'sehir.geonames.csv');
const BASE = 'https://download.geonames.org/export/dump';

const args = process.argv.slice(2);
const refresh = args.includes('--refresh');
const minPop = Number(args[args.indexOf('--min-pop') + 1]) || 15000;

// Mahalle, tarihî, terk edilmiş, yıkılmış yerler şehir sayılmaz
const SKIP_CODES = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW', 'PPLCH']);
// Bu kategorilerdeki sıradan kelimelerle aynı adı taşıyan küçük yerler alınmaz (Elma, Kalem, Aslan…)
const COMMON_CATEGORIES = ['esya', 'hayvan', 'bitki', 'yemek', 'renk', 'meslek', 'spor'];
const BIG_CITY = 100000;

async function download(file) {
  const path = join(cache, file);
  if (existsSync(path) && !refresh) return path;
  process.stdout.write(`↓ ${file} indiriliyor… `);
  const res = await fetch(`${BASE}/${file}`, { headers: { 'User-Agent': 'kuraline-word-seed/1.0' } });
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(path));
  console.log('tamam');
  return path;
}

/** Zip içindeki dosyayı açmadan satır satır okur. */
async function* zipLines(zip, entry) {
  const child = spawn('unzip', ['-p', zip, entry]);
  const failed = new Promise((_, reject) => child.on('error', reject));
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  for await (const line of lines) yield line;
  await Promise.race([new Promise((r) => child.on('close', r)), failed]);
}

function wordsOf(category) {
  const file = join(wordsDir, `${category}.txt`);
  return new Set(existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/).map(foldWord).filter(Boolean) : []);
}

function commonWords() {
  const set = new Set();
  for (const file of readdirSync(wordsDir)) {
    if (!COMMON_CATEGORIES.includes(file.split('.')[0]) || !file.endsWith('.txt')) continue;
    for (const line of readFileSync(join(wordsDir, file), 'utf8').split(/\r?\n/)) {
      const key = foldWord(line);
      if (key) set.add(key);
    }
  }
  return set;
}

mkdirSync(cache, { recursive: true });
const citiesZip = await download('cities15000.zip');
const altZip = await download('alternateNamesV2.zip');

// 1. Şehirler
const cities = new Map();
for await (const line of zipLines(citiesZip, 'cities15000.txt')) {
  const col = line.split('\t');
  const [id, name, , , , , featureClass, code, country] = col;
  const population = Number(col[14]) || 0;
  if (featureClass !== 'P' || SKIP_CODES.has(code)) continue;
  if (population < minPop && code !== 'PPLC') continue;
  cities.set(id, { name, country, population, capital: code === 'PPLC', tr: [] });
}
console.log(`${cities.size} şehir (nüfus ≥ ${minPop} ya da başkent)`);

// 2. Türkçe adlar (Londra, Moskova, Münih…)
let trCount = 0;
for await (const line of zipLines(altZip, 'alternateNamesV2.txt')) {
  // Hızlı ön süzgeç: yalnız Türkçe satırlar ayrıştırılır
  if (!line.includes('\ttr\t')) continue;
  const [, id, lang, name, preferred, , colloquial, historic] = line.split('\t');
  if (lang !== 'tr' || colloquial === '1' || historic === '1') continue;
  const city = cities.get(id);
  if (!city || !name) continue;
  city.tr[preferred === '1' ? 'unshift' : 'push'](name);
  trCount += 1;
}
console.log(`${trCount} Türkçe ad eşlendi`);

// 3. Ad listesi: önce Türkçe adlar, sonra uluslararası ad; büyük şehir önce (tekrarda büyüğü kalır)
const common = commonWords();
// GeoNames'te ülke adı taşıyan kasabalar var (Kolombiya'daki Armenia → "Ermenistan"); başkent değilse alınmaz
const countries = wordsOf('ulke');
const dropped = [];
const seen = new Set();
const rows = [];
for (const city of [...cities.values()].sort((a, b) => b.population - a.population)) {
  for (const raw of [...city.tr, city.name]) {
    const name = raw.replace(/[,"\t]/g, ' ').replace(/\s+/g, ' ').trim();
    const key = foldWord(name);
    // GeoNames bakım kayıtları ("Redford DUPLICATE OF https://…")
    if (!key || seen.has(key) || /duplicate|https?:/i.test(name)) continue;
    // Türkiye'deki her yer (Menemen, Kemer, Çan, Of) oyuncunun bildiği gerçek ilçedir
    const big = city.population >= BIG_CITY || city.capital || city.country === 'TR';
    if ((countries.has(key) && !city.capital) || (!big && (normalizeWord(name).length < 3 || common.has(key)))) {
      if (!dropped.includes(`${name} (${city.country}, ${city.population})`)) dropped.push(`${name} (${city.country}, ${city.population})`);
      continue;
    }
    seen.add(key);
    rows.push(`${name},${city.country},${city.population}`);
  }
}

writeFileSync(
  outFile,
  `name,country,population\n${rows.join('\n')}\n`
);
console.log(`${rows.length} ad → ${outFile.replace(`${root}/`, '')}`);
console.log(`Sıradan kelimeyle çakıştığı ya da çok kısa olduğu için alınmayan ${dropped.length} küçük yer:`);
console.log(`  ${dropped.slice(0, 80).join(', ')}${dropped.length > 80 ? ' …' : ''}`);
console.log('\nSıradaki adım: npm run build:words');
