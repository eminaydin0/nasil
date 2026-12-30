import { useMemo } from 'react';
import { LineChart, Sigma, Gauge, Flame, TrendingUp } from 'lucide-react';
import { AdminTableWrap, AdminPagination } from '../adminUi';
import { usePagination } from '../usePagination';
import { getTimeRangeLabel } from './constants';
import { StatStrip, Panel, ShareBar, EmptyRow, SectionTitle } from './analyticsUi';
import { fmt } from './format';

const isHourly = (timeRange) => timeRange === '24hours' || timeRange === 'today';

function formatBucketLabel(date, timeRange) {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return String(date);

  if (isHourly(timeRange)) {
    return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}

export default function AnalyticsTrendSection({ chartData, timeRange, comparison }) {
  const views = useMemo(() => chartData.map((d) => d.views), [chartData]);
  const total = useMemo(() => views.reduce((s, v) => s + v, 0), [views]);
  const peak = useMemo(() => Math.max(...views, 0), [views]);
  const avg = views.length ? Math.round(total / views.length) : 0;
  const maxBar = peak || 1;

  const trendDelta = comparison?.pageViews;
  const rows = useMemo(() => [...chartData].reverse(), [chartData]);
  const pager = usePagination(rows, { resetKey: timeRange });

  // Çok sayıda nokta varsa etiketleri seyrelt
  const labelEvery = Math.max(1, Math.ceil(chartData.length / 16));

  const strip = [
    { label: 'Toplam', icon: Sigma, value: fmt(total), sub: getTimeRangeLabel(timeRange), spark: views },
    { label: 'Ortalama', icon: Gauge, value: fmt(avg), sub: 'nokta başına' },
    { label: 'En yoğun', icon: Flame, value: fmt(peak), tone: 'orange' },
    {
      label: 'Değişim',
      icon: TrendingUp,
      value:
        typeof trendDelta === 'number' ? `${trendDelta > 0 ? '+' : ''}${trendDelta}%` : '—',
      tone: typeof trendDelta === 'number' ? (trendDelta < 0 ? 'red' : 'green') : undefined,
      sub: 'önceki döneme göre',
    },
  ];

  return (
    <div className="space-y-4">
      <StatStrip items={strip} />

      <Panel
        title="Ziyaret trendi"
        icon={LineChart}
        description={`${getTimeRangeLabel(timeRange)} içindeki sayfa görüntülenmeleri`}
      >
        {chartData.length > 0 ? (
          <div className="flex items-end gap-0.5 overflow-x-auto scroll-touch sm:gap-1">
            {chartData.map((point, i) => {
              const label = formatBucketLabel(point.date, timeRange);
              const isPeak = point.views === peak && peak > 0;
              return (
                <div key={`${point.date}-${i}`} className="group flex min-w-[1.25rem] flex-1 flex-col items-center gap-1">
                  <span className="h-3 text-[10px] font-semibold tabular-nums text-warm-500 opacity-0 group-hover:opacity-100 sm:opacity-100">
                    {chartData.length <= 31 && point.views > 0 ? point.views : ''}
                  </span>
                  <div className="flex h-32 w-full items-end justify-center">
                    <div
                      className={`w-full max-w-[2rem] rounded-t ${isPeak ? 'bg-orange-500' : 'bg-orange-300 group-hover:bg-orange-400'}`}
                      style={{ height: `${Math.max((point.views / maxBar) * 100, point.views > 0 ? 4 : 1)}%` }}
                      title={`${label}: ${point.views}`}
                    />
                  </div>
                  <span className="h-3 max-w-[3.5rem] truncate text-[10px] text-warm-400">
                    {i % labelEvery === 0 ? label : ''}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-10 text-center text-[13px] text-warm-500">Henüz trend verisi yok</p>
        )}
      </Panel>

      <div>
        <SectionTitle title="Dönem detayları" description="Her zaman dilimi için görüntülenme, yeniden eskiye" />
        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          <table>
            <thead>
              <tr>
                <th>{isHourly(timeRange) ? 'Saat' : 'Tarih'}</th>
                <th className="!text-right">Görüntülenme</th>
                <th className="w-56">Yoğunluk</th>
              </tr>
            </thead>
            <tbody>
              {pager.items.length ? (
                pager.items.map((point, i) => (
                  <tr key={`${point.date}-${i}`}>
                    <td className="font-semibold">{formatBucketLabel(point.date, timeRange)}</td>
                    <td className="text-right font-bold tabular-nums">{fmt(point.views)}</td>
                    <td>
                      <ShareBar value={point.views} max={maxBar} />
                    </td>
                  </tr>
                ))
              ) : (
                <EmptyRow colSpan={3}>Henüz trend verisi yok</EmptyRow>
              )}
            </tbody>
          </table>
        </AdminTableWrap>
      </div>
    </div>
  );
}
