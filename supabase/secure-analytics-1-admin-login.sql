-- =====================================================
-- ANALİTİK GÜVENLİĞİ — 1. ADIM (siteyi yayınlamadan ÖNCE çalıştır)
-- Yalnız yeni şeyler ekler; çalışan siteyi etkilemez. Tekrar çalıştırılabilir.
--
-- Admin şifresi artık veritabanında doğrulanır ve 30 günlük bir oturum anahtarı verilir.
-- Panel bu anahtarı "x-admin-token" başlığıyla gönderir; is_admin_request() onu tanır.
-- =====================================================
BEGIN;

-- Anahtarların kendisi değil özeti saklanır
CREATE TABLE IF NOT EXISTS public.admin_sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY; -- politika yok: dışarıdan kimse erişemez
REVOKE ALL ON public.admin_sessions FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_login(p_username TEXT, p_password TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin public.admin_users%ROWTYPE;
  v_token TEXT;
  v_attempts INT;
BEGIN
  SELECT * INTO v_admin
  FROM public.admin_users
  WHERE username = p_username AND is_active = true
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.admin_login_attempts (username, success) VALUES (left(coalesce(p_username, ''), 50), false);
    RETURN json_build_object('success', false, 'error', 'Kullanıcı adı veya şifre hatalı!');
  END IF;

  IF v_admin.locked_until > now() THEN
    RETURN json_build_object('success', false, 'error', 'Hesabınız geçici olarak kilitlendi. Lütfen daha sonra tekrar deneyin.');
  END IF;

  IF v_admin.password_hash IS DISTINCT FROM encode(sha256(convert_to(coalesce(p_password, ''), 'UTF8')), 'hex') THEN
    v_attempts := coalesce(v_admin.login_attempts, 0) + 1;
    UPDATE public.admin_users
    SET login_attempts = CASE WHEN v_attempts >= 5 THEN 0 ELSE v_attempts END,
        locked_until = CASE WHEN v_attempts >= 5 THEN now() + interval '15 minutes' END
    WHERE id = v_admin.id;
    INSERT INTO public.admin_login_attempts (username, success) VALUES (v_admin.username, false);
    RETURN json_build_object('success', false, 'error',
      CASE WHEN v_attempts >= 5
        THEN 'Çok fazla başarısız deneme! Hesabınız 15 dakika kilitlendi.'
        ELSE 'Kullanıcı adı veya şifre hatalı!' END);
  END IF;

  UPDATE public.admin_users
  SET last_login = now(), login_attempts = 0, locked_until = NULL
  WHERE id = v_admin.id;
  INSERT INTO public.admin_login_attempts (username, success) VALUES (v_admin.username, true);

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  DELETE FROM public.admin_sessions WHERE expires_at < now();
  INSERT INTO public.admin_sessions (token_hash, admin_id, expires_at)
  VALUES (encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), v_admin.id::text, now() + interval '30 days');

  RETURN json_build_object(
    'success', true,
    'token', v_token,
    'admin', json_build_object(
      'id', v_admin.id,
      'username', v_admin.username,
      'email', to_jsonb(v_admin) ->> 'email',
      'fullName', to_jsonb(v_admin) ->> 'full_name'
    )
  );
END;
$$;

-- İstek geçerli bir admin anahtarı taşıyor mu? Pasif yapılan adminin anahtarı da geçersizdir.
CREATE OR REPLACE FUNCTION public.is_admin_request()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_sessions s
    JOIN public.admin_users a ON a.id::text = s.admin_id AND a.is_active = true
    WHERE s.expires_at > now()
      AND s.token_hash = encode(sha256(convert_to(
        nullif(current_setting('request.headers', true), '')::json ->> 'x-admin-token', 'UTF8')), 'hex')
  );
$$;

CREATE OR REPLACE FUNCTION public.admin_logout()
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM public.admin_sessions
  WHERE token_hash = encode(sha256(convert_to(
    nullif(current_setting('request.headers', true), '')::json ->> 'x-admin-token', 'UTF8')), 'hex');
$$;

GRANT EXECUTE ON FUNCTION public.admin_login(TEXT, TEXT), public.is_admin_request(), public.admin_logout() TO anon, authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';
