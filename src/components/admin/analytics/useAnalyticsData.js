import { useState, useEffect } from 'react';
import { getStartDateForTimeRange } from '../../../utils/analytics';
import {
  fetchVisitEvents,
  fetchTopGamesAdmin,
  fetchSearchStatsAdmin,
  fetchShareStatsAdmin,
  fetchFunnelStatsAdmin,
} from '../../../utils/analyticsAdmin';
import { buildReport, loadStart } from '../../../lib/visits';

const REFRESH_MS = 60_000;

const EMPTY_ANALYTICS = {
  ...buildReport([], { timeRange: '7days', start: 0 }),
  topGames: [],
  searchStats: [],
  shareStats: [],
  funnel: { homeViews: 0, gameViews: 0, comments: 0, shares: 0, homeToGame: 0, gameToComment: 0 },
  loadError: null,
};

export function useAnalyticsData(games, timeRange) {
  const [analytics, setAnalytics] = useState(EMPTY_ANALYTICS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let events = null;

    const report = () => buildReport(events, { timeRange, start: getStartDateForTimeRange(timeRange).getTime() });

    const load = async () => {
      setLoading(true);
      try {
        const start = getStartDateForTimeRange(timeRange).getTime();
        const [visitEvents, topGames, searchStats, shareStats, funnel] = await Promise.all([
          fetchVisitEvents(loadStart(timeRange, start)),
          fetchTopGamesAdmin(timeRange, games, 10),
          fetchSearchStatsAdmin(timeRange),
          fetchShareStatsAdmin(timeRange),
          fetchFunnelStatsAdmin(timeRange),
        ]);
        if (cancelled) return;
        events = visitEvents;
        setAnalytics({ ...EMPTY_ANALYTICS, ...report(), topGames, searchStats, shareStats, funnel });
      } catch (err) {
        console.error('Analytics error:', err);
        if (!cancelled) {
          setAnalytics({
            ...EMPTY_ANALYTICS,
            loadError: err?.message || 'Analitik verisi yüklenemedi',
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    // Dakikada bir yalnız yeni kayıtlar çekilir: "şu an sitede" ve son girenler güncel kalır
    let refreshing = false;
    const liveTimer = setInterval(async () => {
      if (!events || refreshing) return;
      refreshing = true;
      try {
        // Son kayıttan biraz geriye gidilir (aynı anda yazılanlar kaçmasın), tekrarlar kimlikle elenir
        const last = events.length ? Date.parse(events.at(-1).created_at) : Date.now() - REFRESH_MS;
        const fresh = await fetchVisitEvents(last - 5000);
        if (cancelled) return;
        const known = new Set(events.slice(-1000).map((e) => e.id));
        events = events.concat(fresh.filter((e) => !known.has(e.id)));
        setAnalytics((prev) => ({ ...prev, ...report() }));
      } catch {
        /* bir sonraki turda yeniden denenir */
      } finally {
        refreshing = false;
      }
    }, REFRESH_MS);

    return () => {
      cancelled = true;
      clearInterval(liveTimer);
    };
  }, [games, timeRange]);

  return { analytics, loading };
}
