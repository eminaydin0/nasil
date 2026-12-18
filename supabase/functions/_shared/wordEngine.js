/**
 * İsim Şehir doğrulama motoru (saf mantık). Veri kaynakları `deps` ile verilir:
 * Edge Function Supabase + Gemini bağlar, testler sahte bağımlılık kullanır.
 *
 * Sıra: boş → harf → sözlük → anlamsızlık → önceki kararlar (cache / öneriler) → Gemini.
 * Gemini yalnız sözlükte ve cache'te olmayan kelimeler için, tek istekte toplu çağrılır.
 */
import {
  STATUS,
  categoryKey,
  cleanAnswer,
  editDistance,
  gibberishReason,
  letterMatches,
  matchKey,
  normalizeWord,
  startingLetter,
  strictLetter,
} from './wordRules.js';

export const LIMITS = { items: 150, aiWords: 40, answerLength: 40, categoryLength: 30 };

export const DEFAULT_OPTIONS = {
  minConfidence: 0.8, // bu güvenin altındaki AI kararları hakeme kalır
  aiWaitMs: 4500, // oyuncu bu kadar bekler; AI daha uzun sürerse "checking" döner, iş arka planda biter
};

export class AiError extends Error {
  /** @param {'quota'|'timeout'|'config'|'error'} kind */
  constructor(kind, message) {
    super(message || kind);
    this.kind = kind;
  }
}

const result = (item, status, source, reason, extra = {}) => ({
  key: item.key,
  category: item.category,
  answer: item.answer,
  status,
  source,
  reason,
  ...extra,
});

/** İstek gövdesini temizler, aynı kategori + aynı cevabı teke indirir. */
export function prepareItems(letter, rawItems) {
  const seen = new Map();
  for (const raw of Array.isArray(rawItems) ? rawItems.slice(0, LIMITS.items * 2) : []) {
    const label = String(raw?.category ?? '').slice(0, LIMITS.categoryLength);
    const category = categoryKey(label);
    const answer = cleanAnswer(raw?.answer).slice(0, LIMITS.answerLength);
    const folded = matchKey(category, answer);
    if (!category) continue;
    const key = `${category}|${folded}`;
    if (!seen.has(key)) seen.set(key, { key, category, label, answer, folded, normalized: normalizeWord(answer), letter });
    if (seen.size >= LIMITS.items) break;
  }
  return [...seen.values()];
}

/** Sözlükte aynı kategoride bulunan kayıtlar → karar. Isparta İ turunda geçmez (starting_letter I). */
export function fromDictionary(item, entries) {
  const hit = entries.find((e) => e.starting_letter === item.letter) || null;
  if (hit) return result(item, STATUS.valid, 'dictionary', 'Sözlükte var', { canonical: hit.word });
  return result(item, STATUS.invalid, 'dictionary', `${entries[0].word} ${item.letter} harfiyle başlamıyor`, { canonical: entries[0].word });
}

/** Daha önceki karar (öneri tablosu = AI cache'i) → karar ya da null (bilinmiyor). */
export function fromSuggestion(item, row, minConfidence) {
  if (!row) return null;
  if (row.validation_status === 'rejected') {
    return result(item, STATUS.invalid, row.decided_by === 'admin' ? 'admin' : 'cache', row.ai_reason || 'Daha önce reddedildi');
  }
  if (row.validation_status === 'approved') {
    return fromVerdict(item, { valid: true, confidence: 1, reason: 'Yönetici onayladı', canonical: row.word, source: 'admin', minConfidence: 0 });
  }
  if (!row.ai_verdict) return null;
  return fromVerdict(item, {
    valid: row.ai_verdict === 'valid' ? true : row.ai_verdict === 'invalid' ? false : null,
    confidence: Number(row.ai_confidence) || 0,
    reason: row.ai_reason,
    canonical: row.word,
    source: 'cache',
    minConfidence,
  });
}

function fromVerdict(item, { valid, confidence, reason, canonical, source, minConfidence }) {
  const word = canonical || item.answer;
  if (valid === null || confidence < minConfidence) {
    return result(item, STATUS.review, source, reason || 'Emin olunamadı, hakem karar versin', { confidence, canonical: word });
  }
  if (!valid) return result(item, STATUS.invalid, source, reason || 'Kategoriye uymuyor', { confidence });
  // Türkçe karakter belirsizliği (I/İ, C/Ç…): doğru yazılış başka harfle başlıyorsa geçmez
  if (!strictLetter(word, item.letter)) {
    return result(item, STATUS.invalid, source, `${word} ${startingLetter(word)} harfiyle başlar`, { confidence, canonical: word });
  }
  return result(item, STATUS.valid, source, reason || 'Geçerli', { confidence, canonical: word });
}

/** Gemini'ye giden istek metni. Kategori kararı harften bağımsız saklanır; harfi kod kontrol eder. */
export function buildAiPrompt(items) {
  const rows = items.map((item, id) => ({
    id,
    kategori: item.label || item.category,
    tur_harfi: item.letter,
    cevap: item.answer,
    ...(item.otherCategories?.length ? { sozlukte_bulundugu_kategoriler: item.otherCategories } : {}),
  }));
  return [
    'Türkçe "İsim Şehir Hayvan" oyununun hakemisin. Her cevap için karar ver.',
    'valid=true yalnızca cevap gerçekten var olan bir kelime ya da özel ad ise VE verilen kategoriye açıkça uyuyorsa.',
    'Uydurma, anlamsız ya da kategoriyle ilgisiz cevaplar valid=false. Kategoriye uyup uymadığından emin değilsen confidence 0.6 altında olsun.',
    'Oyuncular Türkçe karakter kullanmadan ya da büyük harfle yazmış olabilir (Cesme = Çeşme, ISTANBUL = İstanbul); bunu hata sayma.',
    'Tek harflik yazım hatasını kabul edebilirsin ama doğru yazılışı canonical alanına yaz.',
    'canonical: cevabın doğru Türkçe yazılışı (tur_harfi hangi yazılışın kastedildiğini seçmene yardım eder). Bilmiyorsan cevabın kendisi.',
    'Harf uyumunu sen değerlendirme; yalnızca kelimenin gerçekliğine ve kategoriye bak.',
    'Kategori anlamları: İsim = insan adı; Şehir = dünyada bir şehir, kasaba ya da ilçe; Ülke = ülke; Hayvan = hayvan türü ya da cinsi;',
    'Bitki = bitki, ağaç, çiçek, meyve, sebze; Eşya = somut, elle tutulur nesne; Meslek = meslek; Yemek = yiyecek ya da yemek;',
    'Marka = gerçek ticari marka; Ünlü = tanınmış gerçek kişi; Renk = renk adı. Başka kategorilerde sağduyunu kullan.',
    'confidence 0 ile 1 arasında. reason en çok 8 kelimelik Türkçe açıklama.',
    'Her id için tam bir sonuç döndür.',
    '',
    JSON.stringify(rows),
  ].join('\n');
}

/** Gemini'nin yapılandırılmış yanıtı için şema (responseSchema). */
export const AI_RESPONSE_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      id: { type: 'INTEGER' },
      valid: { type: 'BOOLEAN' },
      confidence: { type: 'NUMBER' },
      reason: { type: 'STRING' },
      canonical: { type: 'STRING' },
    },
    required: ['id', 'valid', 'confidence', 'reason', 'canonical'],
  },
};

/**
 * Gemini metnini okur. Eksik, bozuk ya da cevaptan çok uzaklaşan doğru yazılışlar emin-değil sayılır.
 * @returns {Array<{valid: boolean|null, confidence: number, reason: string, canonical: string}>} items ile aynı sırada
 */
export function parseAiResponse(text, items) {
  let data;
  try {
    data = JSON.parse(String(text || '').trim());
  } catch {
    const match = String(text || '').match(/\[[\s\S]*\]/);
    try {
      data = match ? JSON.parse(match[0]) : null;
    } catch {
      data = null;
    }
  }
  if (data && !Array.isArray(data) && Array.isArray(data.results)) data = data.results;
  const byId = new Map((Array.isArray(data) ? data : []).filter((r) => r && Number.isInteger(r.id)).map((r) => [r.id, r]));

  return items.map((item, id) => {
    const row = byId.get(id);
    if (!row || typeof row.valid !== 'boolean') {
      return { valid: null, confidence: 0, reason: 'AI bu cevaba karar vermedi', canonical: item.answer };
    }
    let confidence = Math.min(1, Math.max(0, Number(row.confidence) || 0));
    let canonical = cleanAnswer(row.canonical) || item.answer;
    // Sözlükteki gibi büyük harfle başlasın: "ekidna" → "Ekidna", "istanbul" → "İstanbul"
    if (canonical === canonical.toLocaleLowerCase('tr-TR')) canonical = canonical.charAt(0).toLocaleUpperCase('tr-TR') + canonical.slice(1);
    const a = matchKey(item.category, item.answer);
    const c = matchKey(item.category, canonical);
    // AI başka bir kelimeye kaydıysa onun yazılışını alma, kararı da hakeme bırak
    if (editDistance(a, c) > Math.max(2, Math.floor(a.length / 4))) {
      canonical = item.answer;
      if (row.valid) confidence = Math.min(confidence, 0.5);
    }
    return {
      valid: row.valid,
      confidence,
      reason: String(row.reason || '').slice(0, 120),
      canonical: canonical.slice(0, 60),
    };
  });
}

/** AI sonucunu öneri tablosuna yazılacak satıra çevirir. */
export function aiRow(item, verdict, { model, minConfidence }) {
  const sure = verdict.valid !== null && verdict.confidence >= minConfidence;
  const aiVerdict = !sure ? 'uncertain' : verdict.valid ? 'valid' : 'invalid';
  return {
    category: item.category,
    folded_word: item.folded,
    word: verdict.canonical || item.answer,
    normalized_word: normalizeWord(verdict.canonical || item.answer),
    starting_letter: startingLetter(verdict.canonical || item.answer),
    ai_verdict: aiVerdict,
    ai_confidence: verdict.confidence,
    ai_reason: verdict.reason,
    ai_model: model,
    // AI'ın kesin reddettiği kelime bir daha AI'a gitmez; geçerli ve belirsizler yönetici onayı bekler
    validation_status: aiVerdict === 'invalid' ? 'rejected' : 'pending',
    decided_by: aiVerdict === 'invalid' ? 'ai' : null,
  };
}

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(TIMED_OUT), ms))]);
const TIMED_OUT = Symbol('timeout');

/**
 * @param {{letter: string, items: Array<{category: string, answer: string}>}} input
 * @param {{
 *   lookupDictionary: (folded: string[]) => Promise<Array<{category, folded_word, word, starting_letter}>>,
 *   lookupSuggestions: (items) => Promise<Array<object>>,
 *   queue: (items, claim: boolean) => Promise<Set<string>>,  // claim=true: AI'a gönderme hakkı alınan anahtarlar
 *   aiStatus: () => Promise<'ok'|'off'|'limit'|'cooldown'>,
 *   runAi: (prompt: string, count: number) => Promise<{text: string, model: string}>,
 *   saveAi: (rows) => Promise<void>,
 *   aiFailed?: (error: AiError) => Promise<void>,
 *   waitUntil?: (promise: Promise) => void,
 * }} deps
 */
export async function validateBatch(input, deps, options = {}) {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const letter = String(input?.letter ?? '').normalize('NFC').toLocaleUpperCase('tr-TR').slice(0, 1);
  const items = prepareItems(letter, input?.items);
  const out = new Map();
  const meta = { ai: 'unused' };
  if (!letter) return { results: items.map((i) => result(i, STATUS.review, 'rule', 'Harf yok')), ...meta };

  // 1-2. boş ve harf
  let rest = [];
  for (const item of items) {
    if (!item.folded) out.set(item.key, result(item, STATUS.invalid, 'rule', 'Boş'));
    else if (!letterMatches(item.answer, letter)) out.set(item.key, result(item, STATUS.invalid, 'rule', `${letter} harfiyle başlamıyor`));
    else rest.push(item);
  }

  // 3. sözlük (aynı kelimenin diğer kategorilerdeki kaydı AI'a ipucu olur)
  if (rest.length) {
    const rows = await deps.lookupDictionary([...new Set(rest.map((i) => i.folded))]);
    const unknown = [];
    for (const item of rest) {
      const same = rows.filter((r) => r.folded_word === item.folded && r.category === item.category);
      if (same.length) out.set(item.key, fromDictionary(item, same));
      else {
        item.otherCategories = [...new Set(rows.filter((r) => r.folded_word === item.folded).map((r) => r.category))];
        unknown.push(item);
      }
    }
    rest = unknown;
  }

  // 4. anlamsız yazılar AI'a gitmez
  rest = rest.filter((item) => {
    const reason = gibberishReason(item.answer);
    if (reason) out.set(item.key, result(item, STATUS.invalid, 'rule', reason));
    return !reason;
  });

  // 5. daha önce karar verilmiş mi (cache + yönetici kararları)
  if (rest.length) {
    const rows = await deps.lookupSuggestions(rest);
    const byKey = new Map(rows.map((r) => [`${r.category}|${r.folded_word}`, r]));
    rest = rest.filter((item) => {
      const verdict = fromSuggestion(item, byKey.get(item.key), opts.minConfidence);
      if (verdict) out.set(item.key, verdict);
      return !verdict;
    });
  }

  // 6. Gemini
  if (rest.length) {
    const status = await deps.aiStatus().catch(() => 'off');
    if (status !== 'ok') {
      meta.ai = status;
      await deps.queue(rest, false).catch(() => null);
      for (const item of rest) out.set(item.key, result(item, STATUS.review, 'queue', 'Sözlükte yok, hakem karar versin'));
    } else {
      const claimed = await deps.queue(rest, true).catch(() => new Set());
      const mine = rest.filter((item) => claimed.has(item.key)).slice(0, LIMITS.aiWords);
      const mineKeys = new Set(mine.map((i) => i.key));
      for (const item of rest) {
        // Başka bir istek bu kelimeyi şu an kontrol ediyor ya da bu istekte sınır aşıldı
        if (!mineKeys.has(item.key)) out.set(item.key, result(item, STATUS.checking, 'queue', 'Kontrol ediliyor'));
      }
      if (mine.length) {
        meta.ai = 'ok';
        const job = runAiJob(mine, deps, opts);
        const done = await withTimeout(job, opts.aiWaitMs);
        if (done === TIMED_OUT) {
          meta.ai = 'slow';
          deps.waitUntil?.(job.catch(() => null));
          for (const item of mine) out.set(item.key, result(item, STATUS.checking, 'ai', 'Kontrol ediliyor'));
        } else if (done.error) {
          meta.ai = done.error.kind;
          for (const item of mine) out.set(item.key, result(item, STATUS.review, 'queue', 'AI şu an yanıt vermiyor, hakem karar versin'));
        } else {
          mine.forEach((item, i) => {
            const v = done.verdicts[i];
            out.set(item.key, fromVerdict(item, { ...v, source: 'ai', minConfidence: opts.minConfidence }));
          });
        }
      }
    }
  }

  return { results: items.map((item) => out.get(item.key)), ...meta };
}

/** Tek Gemini çağrısı + sonucu kaydetme. Hata fırlatmaz: { verdicts } ya da { error }. */
export async function runAiJob(items, deps, opts = DEFAULT_OPTIONS) {
  try {
    const { text, model } = await deps.runAi(buildAiPrompt(items), items.length);
    const verdicts = parseAiResponse(text, items);
    await deps.saveAi(items.map((item, i) => aiRow(item, verdicts[i], { model, minConfidence: opts.minConfidence })));
    return { verdicts };
  } catch (err) {
    const error = err instanceof AiError ? err : new AiError('error', err?.message);
    await deps.aiFailed?.(error).catch(() => null);
    return { error };
  }
}
