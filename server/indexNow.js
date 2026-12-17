/**
 * IndexNow: yeni ve değişen adresleri Yandex'e ve protokolü kullanan diğer motorlara (Bing…) bildirir.
 * Anahtar gizli değildir; alan adının bize ait olduğunu public/{anahtar}.txt dosyası kanıtlar.
 * Anahtar değişirse o dosyanın adı ve içeriği de değişmeli.
 */
export const INDEXNOW_KEY = '07c5baa6eeaab0c045cd33fe1b30c6b7';

const HOST = 'kuraline.xyz';
const SITE_URL = `https://${HOST}`;
const ENDPOINTS = ['https://yandex.com/indexnow', 'https://api.indexnow.org/indexnow'];
const MAX_URLS = 10000;

/** Yalnız kendi alan adımızdaki https adresleri, tekrarsız. */
export function ownUrls(urls = []) {
  const valid = urls.filter((url) => {
    try {
      return new URL(url).origin === SITE_URL;
    } catch {
      return false;
    }
  });
  return [...new Set(valid)].slice(0, MAX_URLS);
}

/** Her motor için { endpoint, ok, status } döner; ağ hatası fırlatmaz. */
export async function submitToIndexNow(urls, fetchImpl = fetch) {
  const urlList = ownUrls(urls);
  if (!urlList.length) return [];

  const body = JSON.stringify({
    host: HOST,
    key: INDEXNOW_KEY,
    keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
    urlList,
  });

  return Promise.all(
    ENDPOINTS.map(async (endpoint) => {
      try {
        const response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
          body,
          signal: AbortSignal.timeout(8000),
        });
        const detail = response.ok ? '' : (await response.text()).slice(0, 300);
        return { endpoint, ok: response.ok, status: response.status, ...(detail && { detail }) };
      } catch (err) {
        return { endpoint, ok: false, status: 0, detail: err?.message || 'ağ hatası' };
      }
    })
  );
}
