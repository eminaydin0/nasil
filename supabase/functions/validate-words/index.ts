// İsim Şehir — oyun sırasında cevap doğrulama
// Deploy: supabase functions deploy validate-words
// Secret: supabase secrets set GEMINI_API_KEY=... (WORD_GEMINI_MODEL vb. isteğe bağlı)
//
// POST { letter: "E", items: [{ category: "Hayvan", answer: "Eşek" }, ...] }
// → { results: [{ key, category, answer, status, source, reason, canonical? }], ai }
//   status: valid | invalid | review (hakem karar verir) | checking (AI sürüyor, 2-3 sn sonra tekrar sor)
//
// Bu fonksiyon puan hesaplamaz ve hiçbir oyun durumunu değiştirmez: yalnız kelimelere karar verir.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { validateBatch } from '../_shared/wordEngine.js';
import { createWordDeps, wordConfig } from '../_shared/wordDeps.ts';
import { clientIp, createRateLimiter, json, readJson } from '../_shared/http.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});
const config = wordConfig();
const deps = createWordDeps(db, config);
// Bir masa tur başına 1 istek + birkaç tekrar sorgusu atar; 40/dk bol bol yeter
const allow = createRateLimiter(40, 60_000);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return json(null, 204);
  if (req.method !== 'POST') return json({ error: 'POST gerekli' }, 405);
  if (!allow(clientIp(req))) return json({ error: 'Çok sık istek' }, 429);

  const body = await readJson(req);
  if (!body || !Array.isArray(body.items)) return json({ error: 'Geçersiz istek' }, 400);

  try {
    const out = await validateBatch({ letter: String(body.letter ?? ''), items: body.items }, deps, {
      minConfidence: config.minConfidence,
      aiWaitMs: config.aiWaitMs,
    });
    return json(out);
  } catch (err) {
    console.error('[validate-words]', err);
    // İstemci bu durumda eski (hakemli) puanlamaya döner; oyun kilitlenmez
    return json({ error: 'Doğrulama şu an yapılamadı' }, 503);
  }
});
