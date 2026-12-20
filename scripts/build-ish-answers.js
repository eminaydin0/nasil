/**
 * İsim Şehir cevap sayfalarının verisi: supabase/seed/words/*.txt → src/data/ishAnswers.js
 * Yalnız elle hazırlanmış .txt listeleri yayına girer (isim CSV'sinin lisansı yok, GeoNames atıf ister).
 * sehir.txt'de "# --- Yurt dışı" satırından sonrası yurt dışı sayılır; öncesi il (81) ya da Türkiye'den ilçe.
 *
 *   npm run build:answers
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanAnswer, foldWord, startingLetter } from '../supabase/functions/_shared/wordRules.js';
import { ANSWER_CATEGORIES, ANSWER_LETTERS } from '../src/lib/ishAnswers.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'supabase/seed/words');
const out = join(root, 'src/data/ishAnswers.js');

const IL = [
  'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Amasya', 'Ankara', 'Antalya', 'Artvin', 'Aydın', 'Balıkesir', 'Bilecik', 'Bingöl',
  'Bitlis', 'Bolu', 'Burdur', 'Bursa', 'Çanakkale', 'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır', 'Edirne', 'Elazığ', 'Erzincan',
  'Erzurum', 'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkari', 'Hatay', 'Isparta', 'Mersin', 'İstanbul', 'İzmir', 'Kars',
  'Kastamonu', 'Kayseri', 'Kırklareli', 'Kırşehir', 'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Kahramanmaraş', 'Mardin',
  'Muğla', 'Muş', 'Nevşehir', 'Niğde', 'Ordu', 'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop', 'Sivas', 'Tekirdağ', 'Tokat',
  'Trabzon', 'Tunceli', 'Şanlıurfa', 'Uşak', 'Van', 'Yozgat', 'Zonguldak', 'Aksaray', 'Bayburt', 'Karaman', 'Kırıkkale', 'Batman',
  'Şırnak', 'Bartın', 'Ardahan', 'Iğdır', 'Yalova', 'Karabük', 'Kilis', 'Osmaniye', 'Düzce',
];
const ilSet = new Set(IL.map(foldWord));
if (ilSet.size !== 81) throw new Error('İl listesi 81 değil');

const tr = (a, b) => a.localeCompare(b, 'tr');

const ABROAD_MARK = /^#\s*-+\s*Yurt dışı/i;
const abroad = new Set();

function readList(key) {
  const file = join(dir, `${key}.txt`);
  if (!existsSync(file)) return [];
  const seen = new Set();
  const words = [];
  let outside = false;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const raw = line.replace(/^\uFEFF/, '').trim();
    if (ABROAD_MARK.test(raw)) outside = true;
    if (!raw || raw.startsWith('#')) continue;
    const word = cleanAnswer(raw);
    const key2 = foldWord(word);
    if (!word || seen.has(key2)) continue;
    seen.add(key2);
    words.push(word);
    if (outside) abroad.add(key2);
  }
  if (key === 'sehir' && !abroad.size) throw new Error('sehir.txt: "# --- Yurt dışı" satırı bulunamadı');
  return words;
}
const isAbroad = (word) => abroad.has(foldWord(word));

const data = Object.fromEntries(ANSWER_LETTERS.map((l) => [l, {}]));
for (const { key } of ANSWER_CATEGORIES) {
  for (const word of readList(key)) {
    const letter = startingLetter(word);
    if (!data[letter]) continue;
    if (key === 'sehir') {
      const group = ilSet.has(foldWord(word)) ? 'il' : isAbroad(word) ? 'dunya' : 'ilce';
      data[letter].sehir ??= { il: [], ilce: [], dunya: [] };
      data[letter].sehir[group].push(word);
    } else {
      (data[letter][key] ??= []).push(word);
    }
  }
}
for (const groups of Object.values(data)) {
  for (const [key, list] of Object.entries(groups)) {
    if (Array.isArray(list)) list.sort(tr);
    else for (const sub of Object.values(list)) sub.sort(tr);
    if (key === 'sehir') groups[key] = list;
  }
}

const body = `/* Otomatik üretildi: npm run build:answers (scripts/build-ish-answers.js). Elle düzenlemeyin. */\n// Kaynak: supabase/seed/words/*.txt\nexport const ISH_ANSWERS = ${JSON.stringify(data)};\n`;
writeFileSync(out, body);

const total = (g) => Object.values(g).reduce((n, v) => n + (Array.isArray(v) ? v.length : Object.values(v).reduce((a, b) => a + b.length, 0)), 0);
console.log(ANSWER_LETTERS.map((l) => `${l}:${total(data[l])}`).join(' '));
const outside = Object.values(data).flatMap((g) => g.sehir?.dunya || []);
console.log(`yurt dışı şehir ${outside.length}; il ${Object.values(data).reduce((n, g) => n + (g.sehir?.il.length || 0), 0)}`);
