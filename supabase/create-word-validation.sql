-- ════════════════════════════════════════════════════════════════════
-- İsim Şehir kelime doğrulama: sözlük, öneri/AI cache, AI kullanım sayacı
-- Supabase SQL Editor'de bir kez çalıştırın. Tekrar çalıştırmak güvenlidir.
-- Ardından: supabase/seed/sql/word-dictionary-01.sql … -05.sql (başlangıç sözlüğü, sırayla)
--
-- Erişim modeli:
--   • word_dictionary: herkes yalnız aktif kelimeleri OKUYABİLİR, kimse yazamaz.
--   • word_suggestions, word_ai_usage: istemciye tamamen kapalı.
--   • Tüm yazma işlemleri Edge Function'lardan (service role) yapılır:
--       validate-words  → oyun sırasında doğrulama
--       word-admin      → admin paneli (sunucuda şifre doğrulamalı token)
-- ════════════════════════════════════════════════════════════════════

-- ─── 1. Ana sözlük ───
CREATE TABLE IF NOT EXISTS public.word_dictionary (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  word            TEXT NOT NULL CHECK (char_length(word) BETWEEN 1 AND 60),
  normalized_word TEXT NOT NULL CHECK (normalized_word <> ''),   -- Türkçe harfler korunur: "köpek"
  folded_word     TEXT NOT NULL CHECK (folded_word <> ''),       -- eşleştirme anahtarı: "kopek" (Emin = emın)
  category        TEXT NOT NULL CHECK (category ~ '^[a-z0-9-]{1,30}$'),
  starting_letter TEXT NOT NULL CHECK (char_length(starting_letter) = 1),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  source          TEXT NOT NULL DEFAULT 'admin' CHECK (source IN ('seed', 'admin', 'ai', 'import')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Aynı kategoride aynı normalize kelime bir kez
CREATE UNIQUE INDEX IF NOT EXISTS word_dictionary_category_word_key
  ON public.word_dictionary (category, normalized_word);
-- Oyun sırasında arama: katlanmış kelimeyle, tüm kategorilerde (diğer kategori AI'a ipucu olur)
CREATE INDEX IF NOT EXISTS word_dictionary_folded_idx
  ON public.word_dictionary (folded_word) WHERE is_active;
-- Admin filtreleri
CREATE INDEX IF NOT EXISTS word_dictionary_category_letter_idx
  ON public.word_dictionary (category, starting_letter, normalized_word);

-- ─── 2. Öneriler = AI cache'i + yönetici onay kuyruğu ───
-- Sözlükte olmayan her cevap buraya bir kez düşer (kategori + katlanmış kelime tekildir).
--   ai_verdict NULL         → AI kuyruğunda
--   ai_verdict valid        → oyunda geçerli sayılır, yönetici onayı bekler (pending)
--   ai_verdict uncertain    → oyunda hakeme kalır, yönetici karar verir
--   validation_status rejected → bir daha AI'a gitmez, oyunda geçersiz
--   validation_status approved → sözlüğe eklenmiştir
CREATE TABLE IF NOT EXISTS public.word_suggestions (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  word              TEXT NOT NULL CHECK (char_length(word) BETWEEN 1 AND 60),  -- doğru yazılış (AI düzeltir)
  answer            TEXT,                                                      -- oyuncunun ilk yazdığı
  normalized_word   TEXT NOT NULL,
  folded_word       TEXT NOT NULL CHECK (folded_word <> ''),
  category          TEXT NOT NULL CHECK (category ~ '^[a-z0-9-]{1,30}$'),
  starting_letter   TEXT NOT NULL,
  validation_status TEXT NOT NULL DEFAULT 'pending' CHECK (validation_status IN ('pending', 'approved', 'rejected')),
  ai_verdict        TEXT CHECK (ai_verdict IN ('valid', 'invalid', 'uncertain')),
  ai_confidence     REAL CHECK (ai_confidence BETWEEN 0 AND 1),
  ai_reason         TEXT,
  ai_model          TEXT,
  ai_requested_at   TIMESTAMPTZ,
  ai_checked_at     TIMESTAMPTZ,
  decided_by        TEXT CHECK (decided_by IN ('ai', 'admin')),
  times_seen        INTEGER NOT NULL DEFAULT 1,
  last_seen_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS word_suggestions_category_folded_key
  ON public.word_suggestions (category, folded_word);
CREATE INDEX IF NOT EXISTS word_suggestions_status_idx
  ON public.word_suggestions (validation_status, last_seen_at DESC);
CREATE INDEX IF NOT EXISTS word_suggestions_ai_queue_idx
  ON public.word_suggestions (last_seen_at DESC) WHERE ai_verdict IS NULL AND validation_status = 'pending';

-- ─── 3. Günlük AI kullanımı (ücretsiz kota koruması) ───
-- Gün, Gemini kotası gibi Pasifik saatiyle döner.
CREATE TABLE IF NOT EXISTS public.word_ai_usage (
  day            DATE PRIMARY KEY,
  requests       INTEGER NOT NULL DEFAULT 0,
  words          INTEGER NOT NULL DEFAULT 0,
  failures       INTEGER NOT NULL DEFAULT 0,
  cooldown_until TIMESTAMPTZ,
  last_error     TEXT,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── updated_at ───
CREATE OR REPLACE FUNCTION public.word_touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS word_dictionary_touch ON public.word_dictionary;
CREATE TRIGGER word_dictionary_touch BEFORE UPDATE ON public.word_dictionary
  FOR EACH ROW EXECUTE FUNCTION public.word_touch_updated_at();

DROP TRIGGER IF EXISTS word_suggestions_touch ON public.word_suggestions;
CREATE TRIGGER word_suggestions_touch BEFORE UPDATE ON public.word_suggestions
  FOR EACH ROW EXECUTE FUNCTION public.word_touch_updated_at();

-- ─── RLS ───
ALTER TABLE public.word_dictionary  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.word_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.word_ai_usage    ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "word_dictionary_read_active" ON public.word_dictionary;
CREATE POLICY "word_dictionary_read_active" ON public.word_dictionary
  FOR SELECT TO anon, authenticated
  USING (is_active);
-- INSERT/UPDATE/DELETE politikası yok: yalnız service role (Edge Function) yazar.
-- word_suggestions ve word_ai_usage için hiç politika yok: istemci okuyamaz, yazamaz.

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.word_dictionary FROM anon, authenticated;
REVOKE ALL ON public.word_suggestions FROM anon, authenticated;
REVOKE ALL ON public.word_ai_usage FROM anon, authenticated;

-- ─── Sunucu fonksiyonları (yalnız service role çağırır) ───

-- Bilinmeyen cevapları kuyruğa yazar; p_claim ise AI'a gönderme hakkını atomik olarak alır.
-- Aynı kelimeyi aynı anda iki oda sorsa bile yalnız biri AI'a gönderir (45 sn kilit).
CREATE OR REPLACE FUNCTION public.word_queue_answers(p_items JSONB, p_claim BOOLEAN DEFAULT TRUE)
RETURNS TABLE (category TEXT, folded_word TEXT)
LANGUAGE plpgsql
SET search_path = public
AS $$
#variable_conflict use_column
BEGIN
  INSERT INTO word_suggestions AS s (word, answer, normalized_word, folded_word, category, starting_letter)
  SELECT DISTINCT ON (i->>'category', i->>'folded')
         i->>'word', i->>'word', i->>'normalized', i->>'folded', i->>'category', i->>'letter'
  FROM jsonb_array_elements(p_items) AS i
  WHERE coalesce(i->>'folded', '') <> '' AND coalesce(i->>'word', '') <> ''
  ON CONFLICT (category, folded_word)
  DO UPDATE SET times_seen = s.times_seen + 1, last_seen_at = NOW();

  IF NOT p_claim THEN
    RETURN;
  END IF;

  RETURN QUERY
  UPDATE word_suggestions AS s
     SET ai_requested_at = NOW()
    FROM jsonb_array_elements(p_items) AS i
   WHERE s.category = i->>'category'
     AND s.folded_word = i->>'folded'
     AND s.ai_verdict IS NULL
     AND s.validation_status = 'pending'
     AND (s.ai_requested_at IS NULL OR s.ai_requested_at < NOW() - INTERVAL '45 seconds')
  RETURNING s.category, s.folded_word;
END $$;

-- AI çağrısı öncesi kota kontrolü + sayaç. 'ok' | 'limit' | 'cooldown'
CREATE OR REPLACE FUNCTION public.word_ai_take(p_daily_limit INTEGER, p_words INTEGER)
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_day DATE := (NOW() AT TIME ZONE 'America/Los_Angeles')::DATE;
  v_row word_ai_usage;
BEGIN
  INSERT INTO word_ai_usage (day) VALUES (v_day) ON CONFLICT (day) DO NOTHING;
  SELECT * INTO v_row FROM word_ai_usage WHERE day = v_day FOR UPDATE;
  IF v_row.cooldown_until IS NOT NULL AND v_row.cooldown_until > NOW() THEN
    RETURN 'cooldown';
  END IF;
  IF v_row.requests >= p_daily_limit THEN
    RETURN 'limit';
  END IF;
  UPDATE word_ai_usage
     SET requests = requests + 1, words = words + greatest(p_words, 0), updated_at = NOW()
   WHERE day = v_day;
  RETURN 'ok';
END $$;

-- Gemini kota/servis hatası: bir süre AI'a hiç gidilmez, sözlük ve cache çalışmaya devam eder.
CREATE OR REPLACE FUNCTION public.word_ai_failed(p_cooldown_seconds INTEGER, p_error TEXT)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_day DATE := (NOW() AT TIME ZONE 'America/Los_Angeles')::DATE;
BEGIN
  INSERT INTO word_ai_usage (day) VALUES (v_day) ON CONFLICT (day) DO NOTHING;
  UPDATE word_ai_usage
     SET failures = failures + 1,
         last_error = left(p_error, 300),
         cooldown_until = CASE WHEN p_cooldown_seconds > 0 THEN NOW() + make_interval(secs => p_cooldown_seconds) ELSE cooldown_until END,
         updated_at = NOW()
   WHERE day = v_day;
END $$;

-- Admin paneli sayaçları
CREATE OR REPLACE FUNCTION public.word_admin_stats()
RETURNS JSONB
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'total',    (SELECT count(*) FROM word_dictionary),
    'active',   (SELECT count(*) FROM word_dictionary WHERE is_active),
    'byCategory', coalesce((
      SELECT jsonb_agg(jsonb_build_object('category', category, 'count', n) ORDER BY n DESC)
      FROM (SELECT category, count(*) AS n FROM word_dictionary WHERE is_active GROUP BY category) c
    ), '[]'::jsonb),
    'suggestions', jsonb_build_object(
      'pending',  (SELECT count(*) FROM word_suggestions WHERE validation_status = 'pending'),
      'approved', (SELECT count(*) FROM word_suggestions WHERE validation_status = 'approved'),
      'rejected', (SELECT count(*) FROM word_suggestions WHERE validation_status = 'rejected'),
      'queued',   (SELECT count(*) FROM word_suggestions WHERE validation_status = 'pending' AND ai_verdict IS NULL)
    ),
    'ai', (SELECT to_jsonb(u) FROM word_ai_usage u ORDER BY day DESC LIMIT 1)
  );
$$;

REVOKE ALL ON FUNCTION public.word_queue_answers(JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.word_ai_take(INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.word_ai_failed(INTEGER, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.word_admin_stats() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.word_queue_answers(JSONB, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.word_ai_take(INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.word_ai_failed(INTEGER, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.word_admin_stats() TO service_role;
