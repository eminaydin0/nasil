import { CalendarDays, ChevronDown, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { exportAnalyticsData } from '../../../utils/analytics';
import { buildExportPayload } from '../../../utils/analyticsAdmin';
import { AdminTabs } from '../adminUi';
import { TIME_RANGES, ANALYTICS_SECTIONS } from './constants';

/** Liste bölümlerinin sekmede gösterilen kayıt sayısı. */
function sectionCount(id, analytics) {
  if (!analytics) return undefined;
  if (id === 'visitors') return analytics.sessions?.length || undefined;
  if (id === 'pages') return analytics.pageViewStats?.length || undefined;
  if (id === 'searches') return analytics.searchStats?.length || undefined;
  return undefined;
}

export default function AnalyticsToolbar({
  timeRange,
  onTimeRangeChange,
  activeSection,
  onSectionChange,
  analytics,
  loading,
}) {
  const tabs = ANALYTICS_SECTIONS.map(({ id, label }) => ({
    id,
    label,
    count: loading ? undefined : sectionCount(id, analytics),
  }));
  const live = analytics?.liveVisitors || 0;

  return (
    <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
      <div className="min-w-0">
        <AdminTabs tabs={tabs} value={activeSection} onChange={onSectionChange} className="scroll-touch [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" />
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {live > 0 && (
          <span
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[13px] font-semibold text-emerald-700"
            title="Son 5 dakika içinde sitede"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="tabular-nums">{live}</span> canlı
          </span>
        )}

        <div className="relative min-w-0 flex-1 sm:flex-none">
          <CalendarDays size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-warm-400" />
          <select
            value={timeRange}
            onChange={(e) => onTimeRangeChange(e.target.value)}
            aria-label="Zaman aralığı"
            className="h-9 w-full appearance-none rounded-lg border border-warm-200 bg-white pl-8 pr-8 text-[13px] font-semibold text-charcoal-900 transition-colors hover:border-warm-300 focus:outline-none sm:w-auto"
          >
            {TIME_RANGES.map((tr) => (
              <option key={tr.value} value={tr.value}>
                {tr.label}
              </option>
            ))}
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-warm-400" />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => {
            exportAnalyticsData(buildExportPayload(analytics || {}));
            toast.success('Dashboard verisi indirildi');
          }}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-warm-200 bg-white px-3 text-[13px] font-semibold text-warm-800 transition-colors hover:bg-cream-50 disabled:opacity-50"
          title="Seçili dönemin verisini JSON olarak indir"
        >
          <Download size={14} />
          İndir
        </button>
      </div>
    </div>
  );
}
