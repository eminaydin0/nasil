/**
 * POST /api/indexnow  { type: 'news' | 'game', slug }
 * Admin panelinde kaydedilen haberi/oyunu arama motorlarına bildirir.
 *
 * Uç nokta herkese açık olduğu için adres istemciden alınmaz: kayıt veritabanında yayında
 * olmalı ve son birkaç dakikada değişmiş olmalı. Böylece dışarıdan istek yağdırılamaz.
 */
import { createClient } from '@supabase/supabase-js';
import { submitToIndexNow } from '../server/indexNow.js';
import { canonicalNewsSlug } from '../src/constants/newsSlugRedirects.js';
import { isPublishableGame } from '../src/constants/sitemapRoutes.js';
import { gamePath } from '../src/utils/gameSlugAlias.js';

const SITE_URL = 'https://kuraline.xyz';
const RECENT_WINDOW_MS = 15 * 60 * 1000;
const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://yjnipjcevnxrzlgfmeci.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlqbmlwamNldm54cnpsZ2ZtZWNpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NDMyMjUsImV4cCI6MjA4MjUxOTIyNX0.tuUrVzxDlZssFm3pwhB-fSsiL8DQUErHmGeqngvQohc';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function isRecent(row) {
  return Date.now() - new Date(row.updated_at).getTime() <= RECENT_WINDOW_MS;
}

async function resolveUrl(type, slug) {
  if (type === 'news') {
    const { data, error } = await supabase
      .from('news_posts')
      .select('slug, published_at, updated_at')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();
    if (error) throw error;
    if (!data || !isRecent(data)) return null;
    // Zamanlanmış haber henüz yayında sayılmaz
    if (data.published_at && new Date(data.published_at).getTime() > Date.now()) return null;
    return `${SITE_URL}/haberler/${encodeURIComponent(canonicalNewsSlug(data.slug))}`;
  }

  const { data, error } = await supabase
    .from('games')
    .select('slug, name, updated_at')
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw error;
  if (!data || !isRecent(data) || !isPublishableGame(data)) return null;
  return `${SITE_URL}${gamePath(data.slug)}`;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST gerekli' });

  const type = String(req.body?.type || '');
  const slug = String(req.body?.slug || '').trim();
  if (!['news', 'game'].includes(type) || !slug || slug.length > 300) {
    return res.status(400).json({ error: 'type=news|game ve slug gerekli' });
  }

  try {
    const url = await resolveUrl(type, slug);
    if (!url) return res.status(200).json({ submitted: false });

    const results = await submitToIndexNow([url]);
    results.filter((r) => !r.ok).forEach((r) => console.warn('[api/indexnow]', url, r));
    return res.status(200).json({ submitted: results.some((r) => r.ok), url, results });
  } catch (err) {
    console.error('[api/indexnow]', err);
    return res.status(503).json({ error: 'Bildirim gönderilemedi' });
  }
}
