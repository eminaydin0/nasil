// validate-words ve word-admin'in ortak bağımlılıkları: Supabase sorguları + Gemini REST çağrısı.
// GEMINI_API_KEY yalnız burada, sunucuda okunur; istemciye hiçbir yanıtla gönderilmez.

import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { AI_RESPONSE_SCHEMA, AiError } from './wordEngine.js';
import { startingLetter } from './wordRules.js';
import { envNumber } from './http.ts';

type Item = { key: string; category: string; folded: string; normalized: string; answer: string };

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

export function wordConfig() {
  const primary = Deno.env.get('WORD_GEMINI_MODEL')?.trim() || 'gemini-flash-lite-latest';
  const fallbacks = (Deno.env.get('WORD_GEMINI_FALLBACK_MODELS') ?? 'gemini-flash-latest')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return {
    apiKey: Deno.env.get('GEMINI_API_KEY')?.trim() || '',
    models: [...new Set([primary, ...fallbacks])],
    dailyLimit: envNumber('WORD_AI_DAILY_LIMIT', 400), // Gemini isteği / gün (her istek 40 kelimeye kadar)
    minConfidence: Math.min(0.99, envNumber('WORD_AI_MIN_CONFIDENCE', 0.8)),
    aiWaitMs: envNumber('WORD_AI_WAIT_MS', 4500),
    aiTimeoutMs: envNumber('WORD_AI_TIMEOUT_MS', 20000),
    cooldownSeconds: envNumber('WORD_AI_COOLDOWN_SECONDS', 600),
  };
}

const pacificDay = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

async function callGemini(model: string, prompt: string, apiKey: string, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${GEMINI_URL}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: AI_RESPONSE_SCHEMA,
          maxOutputTokens: 8192,
        },
      }),
    });
    if (res.status === 429) throw new AiError('quota', `${model}: kota doldu (429)`);
    if (res.status === 401 || res.status === 403) throw new AiError('config', `${model}: API anahtarı reddedildi (${res.status})`);
    if (res.status === 404 || res.status === 400) throw new AiError('config', `${model}: model ya da istek geçersiz (${res.status}) ${(await res.text()).slice(0, 200)}`);
    if (!res.ok) throw new AiError('error', `${model}: Gemini ${res.status}`);
    const data = await res.json();
    const text = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
    if (!text) throw new AiError('error', `${model}: boş yanıt (${data?.candidates?.[0]?.finishReason ?? data?.promptFeedback?.blockReason ?? '?'})`);
    return text;
  } catch (err) {
    if (err instanceof AiError) throw err;
    if ((err as Error)?.name === 'AbortError') throw new AiError('timeout', `${model}: zaman aşımı`);
    throw new AiError('error', `${model}: ${(err as Error)?.message ?? err}`);
  } finally {
    clearTimeout(timer);
  }
}

export function createWordDeps(db: SupabaseClient, config = wordConfig()) {
  return {
    async lookupDictionary(folded: string[]) {
      if (!folded.length) return [];
      const { data, error } = await db
        .from('word_dictionary')
        .select('category, folded_word, word, starting_letter')
        .in('folded_word', folded)
        .eq('is_active', true)
        .limit(2000);
      if (error) throw error;
      return data ?? [];
    },

    async lookupSuggestions(items: Item[]) {
      if (!items.length) return [];
      const keys = new Set(items.map((i) => i.key));
      const { data, error } = await db
        .from('word_suggestions')
        .select('category, folded_word, word, validation_status, ai_verdict, ai_confidence, ai_reason, decided_by')
        .in('folded_word', [...new Set(items.map((i) => i.folded))])
        .limit(2000);
      if (error) throw error;
      return (data ?? []).filter((r) => keys.has(`${r.category}|${r.folded_word}`));
    },

    async queue(items: Item[], claim: boolean) {
      const payload = items.map((i) => ({
        category: i.category,
        folded: i.folded,
        normalized: i.normalized,
        word: i.answer,
        letter: startingLetter(i.answer),
      }));
      const { data, error } = await db.rpc('word_queue_answers', { p_items: payload, p_claim: claim });
      if (error) throw error;
      return new Set((data ?? []).map((r: { category: string; folded_word: string }) => `${r.category}|${r.folded_word}`));
    },

    async aiStatus() {
      if (!config.apiKey) return 'off';
      const { data } = await db.from('word_ai_usage').select('requests, cooldown_until').eq('day', pacificDay()).maybeSingle();
      if (data?.cooldown_until && new Date(data.cooldown_until).getTime() > Date.now()) return 'cooldown';
      if ((data?.requests ?? 0) >= config.dailyLimit) return 'limit';
      return 'ok';
    },

    async runAi(prompt: string, count: number) {
      const { data: taken, error } = await db.rpc('word_ai_take', { p_daily_limit: config.dailyLimit, p_words: count });
      if (error) throw new AiError('error', error.message);
      if (taken !== 'ok') throw new AiError('quota', `Günlük AI sınırı: ${taken}`);
      let lastError: AiError | null = null;
      // Ücretsiz kota model başınadır: biri dolarsa ya da yoksa sıradakine geçilir
      for (const model of config.models) {
        try {
          return { text: await callGemini(model, prompt, config.apiKey, config.aiTimeoutMs), model };
        } catch (err) {
          lastError = err as AiError;
          console.warn('[word-ai]', lastError.message);
          if (lastError.kind === 'timeout') break;
        }
      }
      throw lastError ?? new AiError('error', 'Model yok');
    },

    async saveAi(rows: Array<Record<string, unknown>>) {
      const now = new Date().toISOString();
      for (const row of rows) {
        const { category, folded_word, ...rest } = row;
        const { error } = await db
          .from('word_suggestions')
          .update({ ...rest, ai_checked_at: now })
          .eq('category', category)
          .eq('folded_word', folded_word)
          .neq('validation_status', 'approved'); // yöneticinin onayladığı kelimeye dokunma
        if (error) console.error('[word-ai] kayıt', error.message);
      }
    },

    async aiFailed(error: AiError) {
      // Kota ve anahtar hatalarında bir süre AI'a gidilmez; geçici hatalarda bekleme yok
      const cooldown = error.kind === 'quota' || error.kind === 'config' ? config.cooldownSeconds : 0;
      await db.rpc('word_ai_failed', { p_cooldown_seconds: cooldown, p_error: error.message });
    },

    waitUntil(promise: Promise<unknown>) {
      // deno-lint-ignore no-explicit-any
      const runtime = (globalThis as any).EdgeRuntime;
      if (runtime?.waitUntil) runtime.waitUntil(promise);
    },
  };
}
