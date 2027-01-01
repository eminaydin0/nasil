/**
 * Tohum dosyasındaki oyunları canlı siteye ekler: kapağı depoya yükler, satırı `games` tablosuna yazar.
 * Zaten var olan slug'a dokunmaz; yarıda kesilirse yeniden çalıştırılabilir.
 *
 *   node scripts/import-games-seed.mjs supabase/seed/games-2026-12-29.json          → yalnızca ne yapacağını söyler
 *   node scripts/import-games-seed.mjs supabase/seed/games-2026-12-29.json --write  → gerçekten ekler
 *
 * Anahtar: VITE_SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY (.env). games tablosu kilitlendikten sonra anon anahtar yazamaz.
 */
import { readFileSync, existsSync } from 'node:fs';

const file = process.argv[2];
const write = process.argv.includes('--write');
if (!file) {
  console.error('Kullanım: node scripts/import-games-seed.mjs <tohum.json> [--write]');
  process.exit(1);
}
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const match = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
}
const URL_BASE = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
if (!URL_BASE || !KEY) {
  console.error('VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY gerekli (.env ya da ortam değişkeni).');
  process.exit(1);
}
const headers = { apikey: KEY, Authorization: `Bearer ${KEY}` };
const BUCKET = 'game-images';

const rows = JSON.parse(readFileSync(file, 'utf8'));
const existing = await fetch(`${URL_BASE}/rest/v1/games?select=slug`, { headers }).then((res) => res.json());
const have = new Set(existing.map((g) => g.slug));
const todo = rows.filter((row) => !have.has(row.slug));
console.log(`Tohumda ${rows.length} oyun; ${rows.length - todo.length} tanesi sitede var, ${todo.length} tanesi eklenecek.`);
if (!write) {
  for (const row of todo) console.log(`  + ${row.category.padEnd(20)} ${row.name}${row._cover ? '' : '  (kapak: üretilen)'}`);
  console.log('\nBu bir denemeydi, hiçbir şey yazılmadı. Eklemek için sonuna --write koy.');
  process.exit(0);
}

let added = 0;
const failed = [];
for (const { _cover: cover, ...row } of todo) {
  try {
    if (cover) {
      const image = await fetch(cover.url);
      if (!image.ok) throw new Error(`kapak indirilemedi (${image.status})`);
      const path = `games/${cover.file}`;
      const upload = await fetch(`${URL_BASE}/storage/v1/object/${BUCKET}/${path}`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': image.headers.get('content-type') || 'image/jpeg', 'x-upsert': 'true' },
        body: Buffer.from(await image.arrayBuffer()),
      });
      if (!upload.ok) throw new Error(`kapak yüklenemedi (${upload.status} ${(await upload.text()).slice(0, 120)})`);
      row.image = `${URL_BASE}/storage/v1/object/public/${BUCKET}/${path}`;
    }
    const res = await fetch(`${URL_BASE}/rest/v1/games`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(row),
    });
    if (!res.ok) throw new Error(`satır yazılamadı (${res.status} ${(await res.text()).slice(0, 160)})`);
    added += 1;
    console.log(`  ✓ ${row.name}`);
  } catch (err) {
    failed.push(`${row.slug}: ${err.message}`);
    console.log(`  ✗ ${row.name}: ${err.message}`);
  }
}
console.log(`\n${added} oyun eklendi${failed.length ? `, ${failed.length} tanesi eklenemedi:\n  ${failed.join('\n  ')}` : '.'}`);
if (added) console.log('Sonraki adım: npm run indexnow, ardından yeni oyunlar /oyunlar listesine girsin diye deploy.');
