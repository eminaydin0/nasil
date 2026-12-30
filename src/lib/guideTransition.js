/**
 * Oyun menüsünde (GuideNav) sayfa değiştirme: menü yerinde durur, yalnız içerik yumuşakça değişir.
 * Gidilecek sayfanın kodu ve oyun kaydı önce hazırlanır, eski sayfa o ana kadar ekranda kalır.
 */
import { flushSync } from 'react-dom';
import { warmGame } from './cinema';

const WAIT_READY_MS = 1200;
const WAIT_PAGE_MS = 1500;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Hedef sayfayı önden hazırlar (üstüne gelince, dokununca ve basınca). */
export function warmGuide(to) {
  const [, , slug, topic] = to.split('/');
  return topic ? import('../pages/GameGuide').catch(() => null) : warmGame({ slug });
}

function waitForPage(to) {
  const ready = () => document.querySelector(`[data-guide-page="${to}"]`);
  if (ready()) return Promise.resolve();
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => ready() && done());
    const timer = setTimeout(done, WAIT_PAGE_MS);
    function done() {
      observer.disconnect();
      clearTimeout(timer);
      resolve();
    }
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-guide-page'] });
  });
}

/** Menü üst çubuğa yapışmışsa yapışık kalır; değilse sayfa kaydırılmaz. */
function settleScroll(y) {
  const anchor = document.querySelector('.gd-bar-anchor');
  const bar = document.querySelector('.gd-bar');
  if (!anchor || !bar) return;
  const stuckAt = anchor.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(bar).top) || 0);
  window.scrollTo({ top: Math.min(y, Math.max(0, stuckAt)), left: 0, behavior: 'instant' });
}

let latest = 0;

export async function goGuide(navigate, to) {
  const turn = ++latest;
  await Promise.race([warmGuide(to), sleep(WAIT_READY_MS)]);
  if (turn !== latest) return; // bu arada başka bir sekmeye basıldı

  const y = window.scrollY;
  const swap = async () => {
    // guideBar: sayfalar açılışta en üste kaydırmasın, konumu burası ayarlar
    flushSync(() => navigate(to, { state: { guideBar: true } }));
    await waitForPage(to);
    settleScroll(y);
  };

  const animate =
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!animate) {
    await swap();
    return;
  }
  const root = document.documentElement;
  root.classList.add('guide-swap');
  try {
    await document.startViewTransition(swap).finished;
  } catch {
    // geçiş yarıda kesildi; sayfa yine de değişti
  } finally {
    if (turn === latest) root.classList.remove('guide-swap');
  }
}
