-- Kural oylaması ("Sizde de böyle mi?") ve ev kuralı yorumları.
-- Supabase SQL Editor'da bir kez çalıştırın. Tekrar çalıştırmak güvenlidir.

-- 1) Yorumlara tür ve kural adımı
ALTER TABLE comments ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'yorum';
ALTER TABLE comments ADD COLUMN IF NOT EXISTS rule_index INTEGER;

DO $$
BEGIN
  ALTER TABLE comments ADD CONSTRAINT comments_kind_check CHECK (kind IN ('yorum', 'ev-kurali'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE comments ADD CONSTRAINT comments_rule_index_check CHECK (rule_index IS NULL OR rule_index BETWEEN 0 AND 49);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_comments_game_kind ON comments(game_id, kind);

-- 2) Kural oyları: tabloya doğrudan erişim yok, yalnızca aşağıdaki iki fonksiyon
CREATE TABLE IF NOT EXISTS rule_votes (
  game_id BIGINT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  rule_index INTEGER NOT NULL CHECK (rule_index BETWEEN 0 AND 49),
  voter_key TEXT NOT NULL CHECK (char_length(voter_key) BETWEEN 16 AND 64),
  vote SMALLINT NOT NULL CHECK (vote IN (1, -1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (game_id, rule_index, voter_key)
);

ALTER TABLE rule_votes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON rule_votes FROM anon, authenticated;

CREATE OR REPLACE FUNCTION rule_vote_counts(p_game_id BIGINT)
RETURNS TABLE (rule_index INTEGER, up BIGINT, down BIGINT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT v.rule_index,
         count(*) FILTER (WHERE v.vote = 1),
         count(*) FILTER (WHERE v.vote = -1)
  FROM rule_votes v
  WHERE v.game_id = p_game_id
  GROUP BY v.rule_index;
$$;

-- p_vote: 1 (evet), -1 (bizde farklı), 0 (oyu geri al)
CREATE OR REPLACE FUNCTION cast_rule_vote(p_game_id BIGINT, p_rule_index INTEGER, p_voter_key TEXT, p_vote INTEGER)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  rule_count INTEGER;
BEGIN
  IF p_vote NOT IN (1, -1, 0) THEN
    RAISE EXCEPTION 'invalid vote';
  END IF;
  IF p_voter_key IS NULL OR char_length(p_voter_key) NOT BETWEEN 16 AND 64 THEN
    RAISE EXCEPTION 'invalid voter';
  END IF;

  SELECT jsonb_array_length(COALESCE(to_jsonb(g.rules), '[]'::jsonb)) INTO rule_count
  FROM games g WHERE g.id = p_game_id;
  IF rule_count IS NULL OR p_rule_index < 0 OR p_rule_index >= rule_count THEN
    RAISE EXCEPTION 'invalid rule';
  END IF;

  IF p_vote = 0 THEN
    DELETE FROM rule_votes
    WHERE game_id = p_game_id AND rule_index = p_rule_index AND voter_key = p_voter_key;
    RETURN;
  END IF;

  INSERT INTO rule_votes (game_id, rule_index, voter_key, vote)
  VALUES (p_game_id, p_rule_index, p_voter_key, p_vote)
  ON CONFLICT (game_id, rule_index, voter_key)
  DO UPDATE SET vote = EXCLUDED.vote, updated_at = now();
END;
$$;

GRANT EXECUTE ON FUNCTION rule_vote_counts(BIGINT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION cast_rule_vote(BIGINT, INTEGER, TEXT, INTEGER) TO anon, authenticated;

-- PostgREST şema önbelleğini yenile
NOTIFY pgrst, 'reload schema';
