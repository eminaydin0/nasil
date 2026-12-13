import { supabase } from './supabase';

/** index.html'deki ön yükleme betiği de bu anahtarı okur (vite.config.js → heroPreloadPlugin). */
export const HERO_CACHE_KEY = 'kuraline:hero-slides';

const FIELDS = 'id, title, description, image_url, badge, button_text, button_link, order_index';

/** Son görülen slaytlar; sayfa yenilenince ilk kare beklemeden çizilir. */
export function readCachedSlides() {
  try {
    const rows = JSON.parse(window.localStorage.getItem(HERO_CACHE_KEY) || 'null');
    if (Array.isArray(rows) && rows.length > 0) return rows;
  } catch {
    /* bozuk önbellek: build anındaki slaytlara düş */
  }
  // İlk ziyaret: prerender'ın ana sayfa HTML'ine gömdüğü slaytlar
  const embedded = typeof window !== 'undefined' ? window.__HERO_SLIDES__ : null;
  return Array.isArray(embedded) && embedded.length > 0 ? embedded : null;
}

function writeCache(rows) {
  try {
    if (rows.length > 0) window.localStorage.setItem(HERO_CACHE_KEY, JSON.stringify(rows));
    else window.localStorage.removeItem(HERO_CACHE_KEY);
  } catch {
    /* gizli sekme / dolu depo */
  }
}

let slidesPromise = null;

/** İlk slayt adresi gelince kapak görseli, React çizimini beklemeden istenir. */
export function getSlides() {
  if (!slidesPromise) {
    slidesPromise = supabase
      .from('carousel_slides')
      .select(FIELDS)
      .eq('is_active', true)
      .order('order_index', { ascending: true })
      .then(({ data, error }) => {
        if (error) throw error;
        const rows = data || [];
        const firstUrl = rows[0]?.image_url;
        if (firstUrl) {
          const preload = new Image();
          preload.fetchPriority = 'high';
          preload.src = firstUrl;
        }
        writeCache(rows);
        return rows;
      })
      .catch((error) => {
        slidesPromise = null;
        throw error;
      });
  }
  return slidesPromise;
}
