/** Admin oturum anahtarı. "Beni hatırla" seçiliyse localStorage'da, değilse sekme kapanana dek saklanır. */
const KEY = 'kuraline_admin_token_v1';

export function readAdminToken() {
  try {
    return localStorage.getItem(KEY) || sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function clearAdminToken() {
  try {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    /* gizli sekme */
  }
}

export function saveAdminToken(token, remember) {
  clearAdminToken();
  (remember ? localStorage : sessionStorage).setItem(KEY, token);
}
