import { useMemo } from 'react';
import {
  Eye,
  Users,
  MessageCircle,
  Search,
  Clock,
  TrendingUp,
  TrendingDown,
  MousePointer,
  Share2,
  Activity,
  LayoutGrid,
  Globe,
  CalendarDays,
} from 'lucide-react';
import { StatStrip, Panel, PanelLink, ShareBar } from './analyticsUi';
import { fmt, formatDuration, CHART_COLORS } from './format';
import RankBadge from './RankBadge';
import { getShare, getTotal, sortByDesc } from './rankingUtils';

export default function AnalyticsOverviewSection({ analytics, stats, onNavigate }) {
  const spark = useMemo(() => analytics.chartData?.map((d) => d.views) || [], [analytics.chartData]);
  const comparison = analytics.comparison || {};
  const today = analytics.todayStats || {};
  const go = (id) => (onNavigate ? () => onNavigate(id) : undefined);

  const engagementScore = useMemo(() => {
    const commentRatio = (stats.totalComments || 0) / Math.max(stats.totalViews || 1, 1);
    const commentScore = Math.min(commentRatio * 100 * 0.2, 20);
    const ratingScore = (parseFloat(stats.avgRating || 0) / 5) * 30;
    const activityScore = Math.min(((stats.totalViews || 0) / 1000) * 30, 30);
    const gamesScore = Math.min(((stats.totalGames || 0) / 50) * 20, 20);
    return Math.round(Math.min(commentScore + ratingScore + activityScore + gamesScore, 100));
  }, [stats]);

  const topPages = useMemo(
    () => sortByDesc(analytics.pageViewStats || [], 'views').slice(0, 5),
    [analytics.pageViewStats]
  );
  const pagesTotal = getTotal(analytics.pageViewStats || [], 'views');

  const sources = useMemo(() => {
    const t = analytics.trafficSources || {};
    return sortByDesc(
      [
        { label: 'Doğrudan', value: t.direct || 0 },
        { label: 'Arama', value: t.search || 0 },
        { label: 'Sosyal Medya', value: t.social || 0 },
        { label: 'Referral', value: t.referral || 0 },
      ],
      'value'
    );
  }, [analytics.trafficSources]);
  const sourceMax = sources[0]?.value || 1;

  const main = [
    { label: 'Görüntülenme', icon: Eye, value: fmt(analytics.totalPageViews), delta: comparison.pageViews, sub: 'sayfa görüntüleme', spark },
    { label: 'Ziyaretçi', icon: Users, value: fmt(analytics.uniqueSessions), delta: comparison.sessions, sub: 'tekil oturum' },
    { label: 'Yorum', icon: MessageCircle, value: fmt(analytics.totalComments), delta: comparison.comments, sub: 'etkileşim' },
    { label: 'Arama', icon: Search, value: fmt(analytics.totalSearches), delta: comparison.searches, sub: 'yapılan arama' },
  ];

  const bounceHigh = analytics.bounceRate > 50;
  const secondary = [
    { label: 'Bugün ziyaretçi', icon: CalendarDays, value: fmt(today.todaySessions), sub: `Dün ${fmt(today.yesterdaySessions)}` },
    { label: 'Bugün görüntülenme', icon: CalendarDays, value: fmt(today.todayViews), sub: `Dün ${fmt(today.yesterdayViews)}` },
    { label: 'Ort. süre', icon: Clock, value: formatDuration(analytics.avgTimeOnSite), sub: 'sitede kalma', title: `${analytics.avgTimeOnSite} saniye` },
    {
      label: 'Hemen çıkma',
      icon: bounceHigh ? TrendingDown : TrendingUp,
      value: `%${analytics.bounceRate}`,
      sub: 'tek sayfa oturum',
      tone: bounceHigh ? 'red' : undefined,
    },
    { label: 'Sayfa / oturum', icon: MousePointer, value: analytics.avgPagePerSession, sub: 'gezilen sayfa' },
    { label: 'Paylaşım', icon: Share2, value: fmt(analytics.totalShares), sub: 'sosyal medya' },
  ];

  return (
    <div className="space-y-4">
      <StatStrip items={main} cols="grid-cols-2 lg:grid-cols-4" />
      <StatStrip items={secondary} cols="grid-cols-2 sm:grid-cols-3 xl:grid-cols-6" />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Etkileşim skoru"
          icon={Activity}
          description="Yorum oranı, puan, aktivite ve içerik hacmi"
        >
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-extrabold tabular-nums text-charcoal-900">{engagementScore}</span>
            <span className="text-[13px] font-semibold text-warm-400">/100</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-warm-100">
            <div className="h-full rounded-full bg-orange-500" style={{ width: `${engagementScore}%` }} />
          </div>
          <dl className="mt-4 divide-y divide-warm-100 text-[13px]">
            <div className="flex items-center justify-between py-2">
              <dt className="text-warm-600">Ana sayfa → Oyun</dt>
              <dd className="font-bold tabular-nums text-charcoal-900">%{analytics.funnel?.homeToGame || 0}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-warm-600">Oyun → Yorum</dt>
              <dd className="font-bold tabular-nums text-charcoal-900">%{analytics.funnel?.gameToComment || 0}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-warm-600">Detaylı oturum</dt>
              <dd className="font-bold tabular-nums text-charcoal-900">{fmt(analytics.sessions?.length)}</dd>
            </div>
          </dl>
        </Panel>

        <Panel
          title="En çok görüntülenen sayfalar"
          icon={LayoutGrid}
          action={<PanelLink onClick={go('pages')}>Tümü</PanelLink>}
          bodyClassName="p-2"
        >
          {topPages.length ? (
            <ul>
              {topPages.map((p, i) => (
                <li key={p.path} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
                  <RankBadge rank={i + 1} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-charcoal-900">{p.label}</p>
                    <p className="truncate text-[11px] text-warm-400">{p.path}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[13px] font-bold tabular-nums text-charcoal-900">{fmt(p.views)}</p>
                    <p className="text-[11px] tabular-nums text-warm-400">%{getShare(p.views, pagesTotal)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-10 text-center text-[13px] text-warm-500">Henüz sayfa verisi yok</p>
          )}
        </Panel>

        <Panel
          title="Trafik kaynakları"
          icon={Globe}
          action={
            <PanelLink onClick={go('traffic')}>
              {analytics.referrerStats?.length ? `${analytics.referrerStats.length} domain` : 'Detay'}
            </PanelLink>
          }
        >
          <ul className="space-y-3">
            {sources.map((s, i) => (
              <li key={s.label}>
                <div className="mb-1 flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2 font-medium text-charcoal-900">
                    <span className="h-2 w-2 rounded-full" style={{ background: CHART_COLORS[i] }} />
                    {s.label}
                  </span>
                  <span className="font-bold tabular-nums text-charcoal-900">%{s.value}</span>
                </div>
                <ShareBar value={s.value} max={sourceMax} color={CHART_COLORS[i]} barWidth="w-full" />
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
