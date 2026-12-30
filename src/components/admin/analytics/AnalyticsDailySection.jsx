import { useMemo } from 'react';
import { CalendarDays, Users, Eye, TrendingUp, Clock3 } from 'lucide-react';
import { AdminTableWrap, AdminPagination } from '../adminUi';
import { usePagination } from '../usePagination';
import { getTimeRangeLabel } from './constants';
import { StatStrip, Panel, ShareBar, EmptyRow, SectionTitle } from './analyticsUi';
import { fmt, formatDuration } from './format';

function formatDay(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return String(date);
  return d.toLocaleDateString('tr-TR', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function AnalyticsDailySection({ dailyStats, hourlyStats, todayStats, timeRange }) {
  const maxViews = useMemo(
    () => Math.max(...(dailyStats || []).map((d) => d.pageViews), 1),
    [dailyStats]
  );
  const maxHour = useMemo(
    () => Math.max(...(hourlyStats || []).map((h) => h.pageViews), 1),
    [hourlyStats]
  );

  const totals = useMemo(() => {
    const list = dailyStats || [];
    return {
      views: list.reduce((a, d) => a + d.pageViews, 0),
      sessions: list.reduce((a, d) => a + d.sessions, 0),
      avgBounce: list.length
        ? Math.round(list.reduce((a, d) => a + d.bounceRate, 0) / list.length)
        : 0,
    };
  }, [dailyStats]);

  const peakHour = useMemo(() => {
    const list = hourlyStats || [];
    if (!list.length) return null;
    return list.reduce((best, h) => (h.pageViews > best.pageViews ? h : best), list[0]);
  }, [hourlyStats]);

  const rows = useMemo(() => [...(dailyStats || [])].reverse(), [dailyStats]);
  const pager = usePagination(rows, { resetKey: timeRange });

  const strip = [
    { label: 'Bugün ziyaret', icon: Users, value: fmt(todayStats?.todaySessions), sub: `Dün ${fmt(todayStats?.yesterdaySessions)}` },
    { label: 'Bugün görüntülenme', icon: Eye, value: fmt(todayStats?.todayViews), sub: `Dün ${fmt(todayStats?.yesterdayViews)}` },
    { label: 'Toplam ziyaret', icon: CalendarDays, value: fmt(totals.sessions), sub: `${fmt(totals.views)} görüntülenme · ${getTimeRangeLabel(timeRange)}` },
    {
      label: 'Tek sayfada çıkan',
      icon: TrendingUp,
      value: `%${totals.avgBounce}`,
      sub: `Yoğun saat: ${peakHour ? `${String(peakHour.hour).padStart(2, '0')}:00` : '—'}`,
    },
  ];

  return (
    <div className="space-y-4">
      <StatStrip items={strip} />

      <Panel
        title="Saatlik yoğunluk"
        icon={Clock3}
        description="Türkiye saati (Europe/Istanbul) — hangi saatte daha çok giriliyor"
        action={
          peakHour && peakHour.pageViews > 0 ? (
            <span className="shrink-0 text-xs text-warm-500">
              En yoğun <strong className="text-charcoal-900">{String(peakHour.hour).padStart(2, '0')}:00</strong>
            </span>
          ) : null
        }
      >
        {hourlyStats?.length ? (
          <div className="flex items-end gap-0.5 overflow-x-auto scroll-touch sm:gap-1">
            {hourlyStats.map((h) => {
              const isPeak = peakHour && h.hour === peakHour.hour && h.pageViews > 0;
              return (
                <div key={h.hour} className="flex min-w-[1.25rem] flex-1 flex-col items-center gap-1">
                  <span className="h-3 text-[10px] font-semibold tabular-nums text-warm-500">
                    {h.pageViews > 0 ? h.pageViews : ''}
                  </span>
                  <div className="flex h-20 w-full items-end justify-center">
                    <div
                      className={`w-full max-w-[1.5rem] rounded-t ${isPeak ? 'bg-orange-500' : 'bg-orange-300 hover:bg-orange-400'}`}
                      style={{ height: `${Math.max((h.pageViews / maxHour) * 100, h.pageViews > 0 ? 6 : 2)}%` }}
                      title={`${String(h.hour).padStart(2, '0')}:00 — ${h.pageViews} görüntülenme, ${h.sessions} oturum`}
                    />
                  </div>
                  <span className="text-[10px] tabular-nums text-warm-400">{String(h.hour).padStart(2, '0')}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-8 text-center text-[13px] text-warm-500">Saatlik veri yok</p>
        )}
      </Panel>

      <div>
        <SectionTitle
          title="Günlük trafik"
          description="Her gün kaç ziyaret oldu, kaç sayfa açıldı, kaçı tek sayfada çıktı, tipik kalma süresi"
        />
        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          <table className="min-w-[680px]">
            <thead>
              <tr>
                <th>Gün</th>
                <th className="!text-right">Ziyaret</th>
                <th>Görüntülenme</th>
                <th className="!text-right">Arama</th>
                <th className="!text-right">Yorum</th>
                <th className="!text-right">Tek sayfada çıkan</th>
                <th className="!text-right">Tipik süre</th>
              </tr>
            </thead>
            <tbody>
              {pager.items.length ? (
                pager.items.map((day) => (
                  <tr key={String(day.date)}>
                    <td className="whitespace-nowrap font-semibold">{formatDay(day.date)}</td>
                    <td className="text-right font-bold tabular-nums">{fmt(day.sessions)}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <span className="w-12 text-right font-semibold tabular-nums">{fmt(day.pageViews)}</span>
                        <ShareBar value={day.pageViews} max={maxViews} className="flex-1" />
                      </div>
                    </td>
                    <td className="text-right tabular-nums text-warm-700">{fmt(day.searches)}</td>
                    <td className="text-right tabular-nums text-warm-700">{fmt(day.comments)}</td>
                    <td className={`text-right tabular-nums ${day.bounceRate > 50 ? 'text-rose-600' : 'text-warm-700'}`}>
                      %{day.bounceRate}
                    </td>
                    <td className="whitespace-nowrap text-right tabular-nums text-warm-700">{formatDuration(day.avgDuration)}</td>
                  </tr>
                ))
              ) : (
                <EmptyRow colSpan={7}>Henüz günlük veri yok</EmptyRow>
              )}
            </tbody>
          </table>
        </AdminTableWrap>
      </div>
    </div>
  );
}
