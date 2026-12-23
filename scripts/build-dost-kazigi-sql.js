/** Dost Kazığı rehber metnini (src/lib/dostKazigi/guide.js) veritabanı güncellemesine çevirir. */
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GUIDE } from '../src/lib/dostKazigi/guide.js';

const text = (value) => `'${value.replace(/'/g, "''")}'`;
const json = (value) => `${text(JSON.stringify(value, null, 2))}::jsonb`;
const out = fileURLToPath(new URL('../supabase/update-dost-kazigi.sql', import.meta.url));

fs.writeFileSync(
  out,
  `-- Dost Kazığı rehberi: kurallar oynanabilir sürümle aynı olsun. Supabase > SQL Editor'de çalıştırılır.
-- Üretildi: node scripts/build-dost-kazigi-sql.js (metin: src/lib/dostKazigi/guide.js)
update public.games set
  players = ${text(GUIDE.players)},
  short_description = ${text(GUIDE.shortDescription)},
  description = ${text(GUIDE.description)},
  rules = ${json(GUIDE.rules)},
  tips = ${json(GUIDE.tips)},
  faq = ${json(GUIDE.faq)},
  updated_at = now()
where slug = 'dost-kazigi';
`
);
console.log('✅ supabase/update-dost-kazigi.sql yazıldı');
