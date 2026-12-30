import { Eye, Users, Clock, LogIn, LogOut, LayoutGrid, Globe, Radio, History } from 'lucide-react';
import { StatStrip, Panel, PanelLink, ShareBar, Note } from './analyticsUi';
import { fmt, formatDuration } from './format';
import { getTimeRangeLabel } from './constants';
import { sortByDesc } from './rankingUtils';
import { percent } from '../../../lib/visits';
import RankBadge from './RankBadge';
import VisitStatus from './VisitStatus';
import { clock, dayLabel, pageLabel, whoOf } from './visitFormat';

/** Adı, çubuğu ve sayısı olan kısa sıralama. */
function RankList({ rows, total, empty }) {
  if (!rows.length) return <p className="py-8 text-center text-[13px] text-warm-500">{empty}</p>;
  const max = rows[0].value;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} title={r.key}>
          <div className="mb-1 flex items-center justify-between gap-3 text-[13px]">
            <span className="truncate font-medium text-charcoal-900">{r.label}</span>
            <span className="shrink-0 tabular-nums text-warm-500">
              <strong className="text-charcoal-900">{fmt(r.value)}</strong> · %{percent(r.value, total)}
            </span>
          </div>
          <ShareBar value={r.value} max={max} barWidth="w-full" />
        </li>
      ))}
    </ul>
  );
}

export default function AnalyticsOverviewSection({ analytics, games, timeRange, onNavigate, onOpenPage }) {
  const { comparison, todayStats: today, pageViewStats: pages, sessions: visits, referrerStats } = analytics;
  const total = analytics.uniqueSessions;
  const topPages = pages.slice(0, 8);

  const top = (key) =>
    sortByDesc(pages, key)
      .filter((p) => p[key] > 0)
      .slice(0, 5)
      .map((p) => ({ key: p.path, label: pageLabel(p.path, games), value: p[key] }));
  const exitTotal = pages.reduce((sum, p) => sum + p.exits, 0);
  const sources = Object.entries(
    referrerStats.reduce((map, r) => ({ ...map, [r.host]: (map[r.host] || 0) + r.sessions }), {})
  ).map(([label, value]) => ({ key: label, label, value }));

  const strip = [
    {
      label: 'Şu an sitede',
      icon: Radio,
      value: fmt(analytics.liveVisitors),
      sub: 'son 5 dakika',
      tone: analytics.liveVisitors ? 'green' : undefined,
    },
    { label: 'Bugün', icon: Users, value: `${fmt(today.todaySessions)} ziyaret`, sub: `Dün ${fmt(today.yesterdaySessions)}` },
    { label: 'Toplam ziyaret', icon: Users, value: fmt(total), delta: comparison.sessions, sub: getTimeRangeLabel(timeRange) },
    {
      label: 'Açılan sayfa',
      icon: Eye,
      value: fmt(analytics.totalPageViews),
      delta: comparison.pageViews,
      sub: `ziyaret başına ${String(analytics.avgPagePerSession).replace('.', ',')}`,
    },
    {
      label: 'Tipik kalma süresi',
      icon: Clock,
      value: formatDuration(analytics.avgTimeOnSite),
      sub: 'ortadaki ziyaret',
      title: 'Ziyaretlerin yarısı bundan kısa, yarısı bundan uzun sürdü',
    },
    { label: 'Tek sayfada çıkan', icon: LogOut, value: `%${analytics.bounceRate}`, sub: 'başka sayfa açmadan' },
  ];

  return (
    <div className="space-y-4">
      <StatStrip items={strip} cols="grid-cols-2 sm:grid-cols-3 xl:grid-cols-6" />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="En çok nereye girildi?"
          icon={LayoutGrid}
          description="Sayfaya tıkla, girenleri gör"
          action={<PanelLink onClick={() => onNavigate('pages')}>Tüm sayfalar</PanelLink>}
          bodyClassName="p-2"
        >
          {topPages.length ? (
            <ul>
              {topPages.map((p, i) => (
                <li key={p.path}>
                  <button
                    type="button"
                    onClick={() => onOpenPage(p.path)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-cream-50"
                  >
                    <RankBadge rank={i + 1} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-charcoal-900">
                        {pageLabel(p.path, games)}
                      </span>
                      <ShareBar value={p.visits} max={topPages[0].visits} barWidth="w-full" className="mt-1" />
                    </span>
                    <span className="w-24 shrink-0 text-right">
                      <span className="block text-[13px] font-bold tabular-nums text-charcoal-900">{fmt(p.visits)} ziyaret</span>
                      <span className="block text-[11px] tabular-nums text-warm-500">{formatDuration(p.time)} kalındı</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-10 text-center text-[13px] text-warm-500">Bu dönemde ziyaret yok</p>
          )}
        </Panel>

        <Panel
          title="Son girenler"
          icon={History}
          description="Dakikada bir yenilenir"
          action={<PanelLink onClick={() => onNavigate('visitors')}>Hepsi</PanelLink>}
          bodyClassName="p-2"
        >
          {visits.length ? (
            <ul>
              {visits.slice(0, 8).map((v) => (
                <li key={v.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5">
                  <span className="w-12 shrink-0 text-[11px] leading-tight text-warm-500">
                    <strong className="block text-[13px] tabular-nums text-charcoal-900">{clock(v.startedAt)}</strong>
                    {dayLabel(v.startedAt)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-charcoal-900">
                      {pageLabel(v.landingPage, games)}
                      {v.pageViews > 1 && <span className="font-normal text-warm-500"> +{v.pageViews - 1} sayfa</span>}
                    </span>
                    <span className="block truncate text-[11px] text-warm-500">
                      {whoOf(v)} · {v.from} · {formatDuration(v.duration)}
                    </span>
                  </span>
                  <VisitStatus visit={v} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-10 text-center text-[13px] text-warm-500">Bu dönemde ziyaret yok</p>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Siteye hangi sayfadan girdiler?" icon={LogIn} description="Ziyaretin ilk sayfası">
          <RankList rows={top('entries')} total={total} empty="Veri yok" />
        </Panel>
        <Panel title="Siteden hangi sayfada çıktılar?" icon={LogOut} description="Ziyaretin son sayfası">
          <RankList rows={top('exits')} total={exitTotal} empty="Veri yok" />
        </Panel>
        <Panel
          title="Nereden geldiler?"
          icon={Globe}
          description="Google, WhatsApp, doğrudan…"
          action={<PanelLink onClick={() => onNavigate('traffic')}>Detay</PanelLink>}
        >
          <RankList rows={sortByDesc(sources).slice(0, 5)} total={total} empty="Veri yok" />
        </Panel>
      </div>

      <Note>
        Yalnız çerezlere izin verenler sayılır; gerçek ziyaret bundan fazladır. Aynı kişi yeni sekmede ya da sonra tekrar
        girerse yeni ziyaret olur. Bir sayfada en çok 30 dakika sayılır.
      </Note>
    </div>
  );
}
