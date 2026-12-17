/**
 * Oyun/haber kaydını sunucu HTML'ine gömer, tarayıcı da ilk çizimde oradan okur.
 *
 * Neden: React açılınca prerender içeriğini siler. Kayıt yalnız Supabase isteğiyle gelseydi,
 * istek başarısız olduğunda (Googlebot'ta oluyor) sayfada sadece hata yazısı kalır ve öyle
 * dizine girerdi. Gömülü kayıt sayfayı hemen doldurur; taze veri arkadan gelip üstüne yazar.
 */
const ELEMENT_ID = 'page-data';

export const GAME_PAGE_SELECT = '*, gallery:game_gallery_images(image_url)';
export const NEWS_PAGE_SELECT =
  '*, related_game:games!related_game_id(id, slug, name, image, short_description)';

/** kind: 'game' | 'news'; slug: adresteki (kanonik) slug; row: ham veritabanı satırı */
export function injectPageData(html, pageData) {
  if (!pageData?.row) return html;
  const json = JSON.stringify(pageData).replace(/</g, '\\u003c');
  return html.replace(
    '</body>',
    () => `<script type="application/json" id="${ELEMENT_ID}">${json}</script>\n  </body>`
  );
}

let cached;

/** Gömülü kayıt bu sayfaya aitse ham satırı, değilse null döner (site içi gezinmede null). */
export function readPageData(kind, slug) {
  if (typeof document === 'undefined') return null;
  if (cached === undefined) {
    try {
      cached = JSON.parse(document.getElementById(ELEMENT_ID)?.textContent || 'null');
    } catch {
      cached = null;
    }
  }
  return cached && cached.kind === kind && cached.slug === slug ? cached.row : null;
}
