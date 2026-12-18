// İsim Şehir — Kelime Yönetimi (admin paneli arka ucu)
// Deploy: supabase functions deploy word-admin
//
// Admin girişi tarayıcıda yapıldığı için tablolara istemciden yazmak güvenli değil.
// Bu fonksiyon admin_users kaydını sunucuda doğrular (aynı SHA-256 şifre özeti, aynı 5 deneme kilidi)
// ve 12 saatlik imzalı bir token verir. Sözlüğe her yazma bu token ile, service role üzerinden yapılır.
//
// POST { action: "login", username, password } → { token, expiresAt }
// POST { action: "...", token, ... }            → işlem sonucu

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { runAiJob } from '../_shared/wordEngine.js';
import { categoryKey, categoryLabel, cleanAnswer, foldWord, matchKey, normalizeWord, startingLetter } from '../_shared/wordRules.js';
import { createWordDeps, wordConfig } from '../_shared/wordDeps.ts';
import { clientIp, createRateLimiter, json, readJson } from '../_shared/http.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});
const config = wordConfig();
const deps = createWordDeps(db, config);
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const PAGE_SIZE = 50;
const loginLimit = createRateLimiter(10, 10 * 60_000);
const actionLimit = createRateLimiter(240, 60_000);

// ─── Token ───
const encoder = new TextEncoder();
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

let keyPromise: Promise<CryptoKey> | null = null;
function signingKey() {
  const secret = Deno.env.get('WORD_ADMIN_TOKEN_SECRET') || `word-admin:${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`;
  keyPromise ??= crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  return keyPromise;
}

async function issueToken(adminId: string) {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payload = b64url(encoder.encode(JSON.stringify({ sub: adminId, exp: expiresAt })));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await signingKey(), encoder.encode(payload)));
  return { token: `${payload}.${b64url(sig)}`, expiresAt };
}

async function verifyToken(token: unknown): Promise<string | null> {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  try {
    const ok = await crypto.subtle.verify('HMAC', await signingKey(), fromB64url(sig), encoder.encode(payload));
    if (!ok) return null;
    const { sub, exp } = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    if (typeof sub !== 'string' || !(exp > Date.now())) return null;
    // Pasifleştirilen admin'in token'ı da geçersiz olur
    const { data } = await db.from('admin_users').select('id').eq('id', sub).eq('is_active', true).maybeSingle();
    return data ? sub : null;
  } catch {
    return null;
  }
}

async function sha256Hex(text: string) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
  return [...hash].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function login(username: string, password: string) {
  const { data: admin } = await db
    .from('admin_users')
    .select('id, password_hash, login_attempts, locked_until')
    .eq('username', username)
    .eq('is_active', true)
    .maybeSingle();
  if (!admin) return json({ error: 'Kullanıcı adı veya şifre hatalı' }, 401);
  if (admin.locked_until && new Date(admin.locked_until).getTime() > Date.now()) {
    return json({ error: 'Hesap geçici olarak kilitli' }, 423);
  }
  if ((await sha256Hex(password)) !== admin.password_hash) {
    const attempts = (admin.login_attempts || 0) + 1;
    await db
      .from('admin_users')
      .update({ login_attempts: attempts, ...(attempts >= 5 ? { locked_until: new Date(Date.now() + 15 * 60_000).toISOString() } : {}) })
      .eq('id', admin.id);
    return json({ error: 'Kullanıcı adı veya şifre hatalı' }, 401);
  }
  return json(await issueToken(admin.id));
}

// ─── Yardımcılar ───
const str = (v: unknown, max = 200) => String(v ?? '').slice(0, max);
const ids = (v: unknown) => (Array.isArray(v) ? v.map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 500) : []);

function dictionaryRow(word: string, category: string, source: string) {
  const clean = cleanAnswer(word);
  const normalized = normalizeWord(clean);
  if (!normalized || !category) return null;
  return {
    word: clean,
    normalized_word: normalized,
    folded_word: matchKey(category, clean),
    category,
    starting_letter: startingLetter(clean),
    source,
  };
}

// deno-lint-ignore no-explicit-any
function applyFilters(query: any, body: Record<string, unknown>) {
  let q = query;
  const search = foldWord(str(body.q, 60));
  const category = body.category ? categoryKey(str(body.category, 40)) : '';
  const letter = str(body.letter, 2).toLocaleUpperCase('tr-TR');
  if (search) q = q.ilike('folded_word', `%${search}%`);
  if (category) q = q.eq('category', category);
  if (letter) q = q.eq('starting_letter', letter);
  return q;
}

function page(body: Record<string, unknown>) {
  const p = Math.max(0, Math.floor(Number(body.page) || 0));
  return [p * PAGE_SIZE, p * PAGE_SIZE + PAGE_SIZE - 1] as const;
}

/** Elle eklenen ya da onaylanan kelimeler için bekleyen öneriler de onaylanmış sayılır. */
async function markSuggestionsApproved(rows: Array<{ category: string; folded_word: string }>) {
  const byCategory = new Map<string, string[]>();
  for (const r of rows) byCategory.set(r.category, [...(byCategory.get(r.category) ?? []), r.folded_word]);
  for (const [category, folded] of byCategory) {
    await db
      .from('word_suggestions')
      .update({ validation_status: 'approved', decided_by: 'admin', reviewed_at: new Date().toISOString() })
      .eq('category', category)
      .in('folded_word', folded);
  }
}

// ─── İşlemler ───
const actions: Record<string, (body: Record<string, unknown>) => Promise<Response>> = {
  async stats() {
    const { data, error } = await db.rpc('word_admin_stats');
    if (error) throw error;
    return json({ ...data, aiConfigured: Boolean(config.apiKey), models: config.models, dailyLimit: config.dailyLimit });
  },

  async list_words(body) {
    const [from, to] = page(body);
    let q = applyFilters(db.from('word_dictionary').select('*', { count: 'exact' }), body);
    if (body.active === true || body.active === false) q = q.eq('is_active', body.active);
    const { data, count, error } = await q.order('normalized_word').range(from, to);
    if (error) throw error;
    return json({ rows: data, count, pageSize: PAGE_SIZE });
  },

  async add_words(body) {
    const category = categoryKey(str(body.category, 40));
    const words = Array.isArray(body.words) ? body.words.slice(0, 3000).map((w) => str(w, 60)) : [];
    const rows = new Map<string, NonNullable<ReturnType<typeof dictionaryRow>>>();
    for (const w of words) {
      const row = dictionaryRow(w, category, 'admin');
      if (row && !rows.has(row.normalized_word)) rows.set(row.normalized_word, row);
    }
    if (!category || !rows.size) return json({ error: 'Kategori ve en az bir kelime gerekli' }, 400);
    let added = 0;
    const list = [...rows.values()];
    for (let i = 0; i < list.length; i += 500) {
      const { data, error } = await db
        .from('word_dictionary')
        .upsert(list.slice(i, i + 500), { onConflict: 'category,normalized_word', ignoreDuplicates: true })
        .select('id');
      if (error) throw error;
      added += data?.length ?? 0;
    }
    await markSuggestionsApproved(list);
    return json({ added, skipped: list.length - added, invalid: words.length - list.length });
  },

  async update_word(body) {
    const id = Number(body.id);
    const { data: current } = await db.from('word_dictionary').select('*').eq('id', id).maybeSingle();
    if (!current) return json({ error: 'Kelime bulunamadı' }, 404);
    const patch: Record<string, unknown> = {};
    if (body.word !== undefined || body.category !== undefined) {
      const row = dictionaryRow(body.word !== undefined ? str(body.word, 60) : current.word, body.category !== undefined ? categoryKey(str(body.category, 40)) : current.category, current.source);
      if (!row) return json({ error: 'Kelime boş olamaz' }, 400);
      const { source: _s, ...rest } = row;
      Object.assign(patch, rest);
    }
    if (typeof body.is_active === 'boolean') patch.is_active = body.is_active;
    const { data, error } = await db.from('word_dictionary').update(patch).eq('id', id).select().single();
    if (error?.code === '23505') return json({ error: 'Bu kelime o kategoride zaten var' }, 409);
    if (error) throw error;
    return json({ row: data });
  },

  async set_active(body) {
    const list = ids(body.ids);
    const { error } = await db.from('word_dictionary').update({ is_active: Boolean(body.active) }).in('id', list);
    if (error) throw error;
    return json({ updated: list.length });
  },

  async delete_words(body) {
    const list = ids(body.ids);
    const { error } = await db.from('word_dictionary').delete().in('id', list);
    if (error) throw error;
    return json({ deleted: list.length });
  },

  async list_suggestions(body) {
    const [from, to] = page(body);
    let q = applyFilters(db.from('word_suggestions').select('*', { count: 'exact' }), body);
    const status = str(body.status, 20);
    if (['pending', 'approved', 'rejected'].includes(status)) q = q.eq('validation_status', status);
    if (['valid', 'invalid', 'uncertain'].includes(str(body.ai, 20))) q = q.eq('ai_verdict', str(body.ai, 20));
    if (body.ai === 'queued') q = q.is('ai_verdict', null);
    const { data, count, error } = await q.order('times_seen', { ascending: false }).order('last_seen_at', { ascending: false }).range(from, to);
    if (error) throw error;
    return json({ rows: data, count, pageSize: PAGE_SIZE });
  },

  /** decision: approve (sözlüğe ekler) | reject (bir daha AI'a gitmez, oyunda geçersiz) | pending (geri al) */
  async review(body) {
    const list = ids(body.ids);
    const decision = str(body.decision, 10);
    if (!list.length || !['approve', 'reject', 'pending'].includes(decision)) return json({ error: 'Geçersiz karar' }, 400);
    const { data: rows, error } = await db.from('word_suggestions').select('*').in('id', list);
    if (error) throw error;
    const now = new Date().toISOString();
    let added = 0;
    if (decision === 'approve') {
      const dict = rows
        .map((r) => dictionaryRow(r.word, r.category, r.ai_verdict === 'valid' ? 'ai' : 'admin'))
        .filter(Boolean);
      if (dict.length) {
        const { data, error: insertError } = await db
          .from('word_dictionary')
          .upsert(dict, { onConflict: 'category,normalized_word', ignoreDuplicates: true })
          .select('id');
        if (insertError) throw insertError;
        added = data?.length ?? 0;
      }
    }
    const status = decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'pending';
    const { error: updateError } = await db
      .from('word_suggestions')
      .update({ validation_status: status, decided_by: decision === 'pending' ? null : 'admin', reviewed_at: decision === 'pending' ? null : now })
      .in('id', list);
    if (updateError) throw updateError;
    return json({ updated: list.length, added });
  },

  /** Kuyruktaki (AI'a hiç gitmemiş) ya da seçilen önerileri Gemini'ye toplu sorar. */
  async run_ai(body) {
    const status = await deps.aiStatus();
    if (status !== 'ok') return json({ error: status === 'off' ? 'GEMINI_API_KEY tanımlı değil' : status === 'limit' ? 'Günlük AI sınırı doldu' : 'AI kısa bir süre beklemede (kota)' }, 409);
    const selected = ids(body.ids);
    let q = db.from('word_suggestions').select('*').eq('validation_status', 'pending');
    q = selected.length ? q.in('id', selected) : q.is('ai_verdict', null).order('times_seen', { ascending: false });
    const { data: rows, error } = await q.limit(40);
    if (error) throw error;
    if (!rows?.length) return json({ checked: 0 });
    const items = rows.map((r) => ({
      key: `${r.category}|${r.folded_word}`,
      category: r.category,
      label: categoryLabel(r.category),
      answer: r.answer || r.word,
      folded: r.folded_word,
      normalized: r.normalized_word,
      letter: r.starting_letter,
    }));
    const outcome = await runAiJob(items, deps, { minConfidence: config.minConfidence, aiWaitMs: config.aiWaitMs });
    if (outcome.error) return json({ error: `AI hatası: ${outcome.error.message}` }, 502);
    return json({ checked: items.length });
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return json(null, 204);
  if (req.method !== 'POST') return json({ error: 'POST gerekli' }, 405);
  const body = await readJson(req, 512_000);
  if (!body) return json({ error: 'Geçersiz istek' }, 400);
  const ip = clientIp(req);

  try {
    if (body.action === 'login') {
      if (!loginLimit(ip)) return json({ error: 'Çok fazla deneme, biraz bekleyin' }, 429);
      return await login(str(body.username, 50), str(body.password, 200));
    }
    if (!actionLimit(ip)) return json({ error: 'Çok sık istek' }, 429);
    const adminId = await verifyToken(body.token);
    if (!adminId) return json({ error: 'Oturum geçersiz', auth: false }, 401);
    const handler = actions[String(body.action)];
    if (!handler) return json({ error: 'Bilinmeyen işlem' }, 400);
    return await handler(body);
  } catch (err) {
    console.error('[word-admin]', err);
    return json({ error: (err as Error)?.message || 'Sunucu hatası' }, 500);
  }
});
