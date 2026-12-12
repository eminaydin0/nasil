import { LCP_HERO_IMAGE, heroImageSrc } from '../constants/lcpHero';
import { getSlides, readCachedSlides } from './heroSlides';

let pending = null;

/** Kapak görseli inene kadar istatistik ve alt bölüm isteklerini bekletir. */
export function afterHeroImage() {
  if (pending) return pending;
  pending = new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve();
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const timer = window.setTimeout(finish, 2200);
    const waitFor = (src) => {
      const img = new Image();
      img.onload = () => {
        window.clearTimeout(timer);
        finish();
      };
      img.onerror = img.onload;
      img.src = heroImageSrc(src) || LCP_HERO_IMAGE;
      if (img.complete && img.naturalWidth) img.onload();
    };
    // Ana sayfa dışında kapak yok; ilk slayt (önbellekten ya da sorgudan) beklenir
    const cached = readCachedSlides()?.[0]?.image_url;
    if (window.location.pathname !== '/') waitFor(null);
    else if (cached) waitFor(cached);
    else getSlides().then((rows) => waitFor(rows[0]?.image_url), () => waitFor(null));
  });
  return pending;
}