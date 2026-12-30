/**
 * Admin analytics — Supabase RPC öncelikli, paginated client fallback
 */
import { supabase } from '../lib/supabase';
import { getStartDateForTimeRange } from './analytics';

const PAGE_SIZE = 1000;
const MAX_ROWS = 20000;

async function rpcJson(name, params) {
  const { data, error } = await supabase.rpc(name, params);
  if (error) throw error;
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return data;
    }
  }
  return data;
}

/** Supabase 1000 satır limitini aşmak için sayfalı çekim */
export async function fetchEventsPaginated(buildQuery, { maxRows = MAX_ROWS } = {}) {
  const rows = [];
  let from = 0;

  while (from < maxRows) {
    const to = Math.min(from + PAGE_SIZE - 1, maxRows - 1);
    const { data, error } = await buildQuery().range(from, to);
    if (error) throw error;
    if (!data?.length) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return rows;
}

const VISIT_COLUMNS = [
  'id, session_id, event_type, created_at',
  ...['page', 'landing_page', 'source', 'referrer_host', 'utm_source', 'utm_medium', 'device_type', 'user_id', 'user_email', 'final'].map(
    (key) => `${key}:event_data->>${key}`
  ),
].join(', ');
const PARALLEL_PAGES = 6;

/**
 * Ziyaret hesabı (lib/visits.js) için ham olaylar, eskiden yeniye.
 * since: ms ya da null (hepsi)
 */
export async function fetchVisitEvents(since = null) {
  const page = async (index) => {
    let query = supabase.from('analytics_events').select(VISIT_COLUMNS).order('created_at', { ascending: true }).order('id');
    if (since != null) query = query.gte('created_at', new Date(since).toISOString());
    const { data, error } = await query.range(index * PAGE_SIZE, (index + 1) * PAGE_SIZE - 1);
    if (error) throw error;
    return data || [];
  };

  const rows = await page(0);
  let index = 1;
  let more = rows.length === PAGE_SIZE;
  while (more) {
    const batch = await Promise.all(Array.from({ length: PARALLEL_PAGES }, (_, i) => page(index + i)));
    for (const part of batch) rows.push(...part);
    more = batch.at(-1).length === PAGE_SIZE;
    index += PARALLEL_PAGES;
  }
  return rows;
}

let bundleCache = { key: null, promise: null };

/** Tek seferde event çek → tüm detay metrikleri üret (RPC yoksa). Aynı timeRange için cache. */
async function loadEventsBundle(timeRange) {
  if (bundleCache.key === timeRange && bundleCache.promise) return bundleCache.promise;

  const promise = (async () => {
    const startDate = getStartDateForTimeRange(timeRange);
    const events = await fetchEventsPaginated(() =>
      supabase
        .from('analytics_events')
        .select('session_id, event_type, event_data, referrer, user_agent, created_at, game_id')
        .gte('created_at', startDate.toISOString())
        .order('created_at', { ascending: true })
    );
    return { events };
  })();

  bundleCache = { key: timeRange, promise };
  promise.finally(() => {
    setTimeout(() => {
      if (bundleCache.promise === promise) bundleCache = { key: null, promise: null };
    }, 8000);
  });

  return promise;
}

export async function fetchTopGamesAdmin(timeRange, games = [], limit = 10) {
  const startDate = getStartDateForTimeRange(timeRange);
  try {
    const data = await rpcJson('get_analytics_top_games_stats', {
      p_start_date: startDate.toISOString(),
      p_limit: limit,
    });
    if (Array.isArray(data) && data.length) {
      return data.map((row) => {
        const gameId = Number(row.id);
        const game = games.find((g) => g.id === gameId);
        return {
          id: gameId,
          name: game?.name || `Oyun #${gameId}`,
          image: game?.image || '',
          views: Number(row.views) || 0,
          comments: Number(row.comments) || 0,
        };
      });
    }
  } catch {
    /* fallback */
  }

  const { events } = await loadEventsBundle(timeRange);
  const viewCounts = {};
  const commentCounts = {};
  for (const row of events) {
    if (!row.game_id) continue;
    if (row.event_type === 'game_view') viewCounts[row.game_id] = (viewCounts[row.game_id] || 0) + 1;
    if (row.event_type === 'comment_submit') {
      commentCounts[row.game_id] = (commentCounts[row.game_id] || 0) + 1;
    }
  }
  const ids = new Set([...Object.keys(viewCounts), ...Object.keys(commentCounts)]);
  return [...ids]
    .map((id) => {
      const gameId = Number(id);
      const game = games.find((g) => g.id === gameId);
      return {
        id: gameId,
        name: game?.name || `Oyun #${gameId}`,
        image: game?.image || '',
        views: viewCounts[gameId] || 0,
        comments: commentCounts[gameId] || 0,
      };
    })
    .sort((a, b) => b.views - a.views || b.comments - a.comments)
    .slice(0, limit);
}

export async function fetchSearchStatsAdmin(timeRange, limit = 15) {
  const startDate = getStartDateForTimeRange(timeRange);
  try {
    const data = await rpcJson('get_analytics_search_stats', {
      p_start_date: startDate.toISOString(),
      p_limit: limit,
    });
    if (Array.isArray(data)) {
      return data.map((row) => ({ term: row.term, count: Number(row.count) || 0 }));
    }
  } catch {
    /* fallback */
  }

  const { events } = await loadEventsBundle(timeRange);
  const counts = {};
  for (const row of events) {
    if (row.event_type !== 'search') continue;
    const term = (row.event_data?.search_term || '').trim().toLowerCase();
    if (!term || term.length < 2) continue;
    counts[term] = (counts[term] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([term, count]) => ({ term, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export async function fetchShareStatsAdmin(timeRange, limit = 8) {
  const startDate = getStartDateForTimeRange(timeRange);
  try {
    const data = await rpcJson('get_analytics_share_stats', {
      p_start_date: startDate.toISOString(),
      p_limit: limit,
    });
    if (Array.isArray(data)) {
      return data.map((row) => ({ platform: row.platform, count: Number(row.count) || 0 }));
    }
  } catch {
    /* fallback */
  }

  const { events } = await loadEventsBundle(timeRange);
  const counts = {};
  for (const row of events) {
    if (row.event_type !== 'share_click') continue;
    const platform = (row.event_data?.platform || 'bilinmeyen').toLowerCase();
    counts[platform] = (counts[platform] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([platform, count]) => ({ platform, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export async function fetchFunnelStatsAdmin(timeRange) {
  const startDate = getStartDateForTimeRange(timeRange);
  try {
    const data = await rpcJson('get_analytics_funnel_stats', {
      p_start_date: startDate.toISOString(),
    });
    if (data && typeof data === 'object') {
      return {
        homeViews: Number(data.homeViews) || 0,
        gameViews: Number(data.gameViews) || 0,
        comments: Number(data.comments) || 0,
        shares: Number(data.shares) || 0,
        homeToGame: Number(data.homeToGame) || 0,
        gameToComment: Number(data.gameToComment) || 0,
      };
    }
  } catch {
    /* fallback */
  }

  const { events } = await loadEventsBundle(timeRange);
  let homeViews = 0;
  let gameViews = 0;
  let comments = 0;
  let shares = 0;
  for (const row of events) {
    if (row.event_type === 'page_view') {
      const page = row.event_data?.page || '';
      if (page === '/' || page.startsWith('/?')) homeViews += 1;
    } else if (row.event_type === 'game_view') gameViews += 1;
    else if (row.event_type === 'comment_submit') comments += 1;
    else if (row.event_type === 'share_click') shares += 1;
  }
  return {
    homeViews,
    gameViews,
    comments,
    shares,
    homeToGame: homeViews ? Math.min(Math.round((gameViews / homeViews) * 100), 100) : 0,
    gameToComment: gameViews ? Math.min(Math.round((comments / gameViews) * 100), 100) : 0,
  };
}

export function buildExportPayload(analytics) {
  return {
    exportedAt: new Date().toISOString(),
    summary: {
      totalPageViews: analytics.totalPageViews,
      uniqueSessions: analytics.uniqueSessions,
      totalComments: analytics.totalComments,
      totalSearches: analytics.totalSearches,
      totalShares: analytics.totalShares,
      avgTimeOnSite: analytics.avgTimeOnSite,
      bounceRate: analytics.bounceRate,
      avgPagePerSession: analytics.avgPagePerSession,
      deviceStats: analytics.deviceStats,
      trafficSources: analytics.trafficSources,
      liveVisitors: analytics.liveVisitors,
      today: analytics.todayStats,
    },
    daily: analytics.dailyStats,
    hourly: analytics.hourlyStats,
    referrers: analytics.referrerStats,
    sessions: analytics.sessions,
    pages: analytics.pageViewStats,
    games: analytics.topGames,
    searches: analytics.searchStats,
    shares: analytics.shareStats,
    funnel: analytics.funnel,
    chart: analytics.chartData,
  };
}
