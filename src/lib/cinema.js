/**
 * Sinematik geçiş: oyun kartına basınca kapak görseli oyun sayfasındaki büyük görsele akar.
 *
 * İki parça:
 *  - warmGame: kartın üstüne gelindiğinde (ya da dokunulduğunda) sayfa kodunu ve oyun kaydını
 *    önden getirir. Böylece tıklanınca sayfa beklemeden dolu açılır.
 *  - flyToGame: tarayıcı View Transitions destekliyorsa görseli taşıyarak geçer; desteklemiyorsa
 *    ya da kullanıcı hareket azaltmayı seçtiyse düz geçiş yapar.
 */
import { flushSync } from 'react-dom';
import { supabase } from './supabase';
import { GAME_PAGE_SELECT } from './pageData';
import { coverSrc } from './coverImage';

const rows = new Map();
const pending = new Map();
const MAX_ROWS = 40;
const WAIT_DATA_MS = 350;
const WAIT_HERO_MS = 450;
const NAME = 'game-cover';

/** Önden getirilmiş ham oyun satırı (yoksa null). */
export function peekGame(slug) {
  return rows.get(slug) || null;
}

export function warmGame(game) {
  const slug = game?.slug;
  if (!slug) return Promise.resolve(null);
  if (rows.has(slug)) return Promise.resolve(rows.get(slug));
  if (pending.has(slug)) return pending.get(slug);

  import('../pages/GameDetail').catch(() => {});
  if (game.image && typeof Image !== 'undefined') {
    const src = coverSrc(game, 1200);
    if (src) new Image().src = src;
  }

  const job = Promise.resolve(
    supabase.from('games').select(GAME_PAGE_SELECT).eq('slug', slug).maybeSingle()
  )
    .then(({ data }) => {
      if (data) {
        if (rows.size >= MAX_ROWS) rows.delete(rows.keys().next().value);
        rows.set(slug, data);
      }
      return data || null;
    })
    .catch(() => null)
    .finally(() => pending.delete(slug));
  pending.set(slug, job);
  return job;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function canFly() {
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function') return false;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function waitForHero() {
  return new Promise((resolve) => {
    const ready = () => document.querySelector('.gd-hero-img');
    if (ready()) return resolve();
    const observer = new MutationObserver(() => {
      if (ready()) done();
    });
    const timer = setTimeout(done, WAIT_HERO_MS);
    function done() {
      observer.disconnect();
      clearTimeout(timer);
      resolve();
    }
    observer.observe(document.body, { childList: true, subtree: true });
    return undefined;
  });
}

let flying = false;

/** image: karttaki <img>; yoksa yalnızca yumuşak geçiş olur. */
export async function flyToGame(navigate, game, image) {
  const to = `/oyun/${game.slug}`;
  if (!canFly() || flying) {
    navigate(to);
    return;
  }
  flying = true;
  try {
    await Promise.race([warmGame(game), sleep(WAIT_DATA_MS)]);

    // Sayfada aynı adı taşıyan iki görsel olursa tarayıcı geçişi iptal eder.
    const oldHero = document.querySelector('.gd-hero-img');
    if (oldHero) oldHero.style.viewTransitionName = 'none';
    if (image) image.style.viewTransitionName = NAME;

    const transition = document.startViewTransition(async () => {
      if (image) image.style.viewTransitionName = '';
      flushSync(() => navigate(to));
      if (oldHero) oldHero.style.viewTransitionName = '';
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      await waitForHero();
    });
    await transition.finished.catch(() => {});
  } catch {
    navigate(to);
  } finally {
    flying = false;
  }
}
