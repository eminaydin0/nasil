/**
 * Kelime Yönetimi istemcisi. Tüm işlemler word-admin Edge Function'ı üzerinden, sunucuda doğrulanan
 * admin token'ı ile yapılır; tarayıcı sözlük tablolarına doğrudan yazamaz.
 */
import { supabase } from './supabase';

const TOKEN_KEY = 'kuraline_word_admin_v1';

function readToken() {
  try {
    const saved = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null');
    return saved && saved.expiresAt > Date.now() + 60_000 ? saved.token : null;
  } catch {
    return null;
  }
}

export const hasWordAdminToken = () => Boolean(readToken());

export function clearWordAdminToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* gizli sekme */
  }
}

async function invoke(body) {
  const { data, error } = await supabase.functions.invoke('word-admin', { body });
  if (!error) return data;
  // Fonksiyon hata kodu döndüğünde gövdeyi oku
  let payload = null;
  try {
    payload = await error.context?.json?.();
  } catch {
    payload = null;
  }
  const err = new Error(payload?.error || (error.name === 'FunctionsFetchError' ? 'word-admin fonksiyonuna ulaşılamadı (deploy edildi mi?)' : error.message));
  if (payload?.auth === false || error.context?.status === 401) err.auth = true;
  throw err;
}

/** Admin girişinde arka planda çağrılır; başarısız olursa sayfa şifreyi yeniden ister. */
export async function wordAdminLogin(username, password) {
  const data = await invoke({ action: 'login', username, password });
  localStorage.setItem(TOKEN_KEY, JSON.stringify({ token: data.token, expiresAt: data.expiresAt }));
  return true;
}

export async function wordAdmin(action, payload = {}) {
  const token = readToken();
  if (!token) {
    const err = new Error('Kelime yönetimi için şifreni yeniden gir');
    err.auth = true;
    throw err;
  }
  try {
    return await invoke({ action, token, ...payload });
  } catch (err) {
    if (err.auth) clearWordAdminToken();
    throw err;
  }
}
