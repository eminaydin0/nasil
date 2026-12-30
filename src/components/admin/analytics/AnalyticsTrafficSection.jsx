import { useMemo, useState } from 'react';
import { Monitor, Globe, Info } from 'lucide-react';
import { Donut } from '../charts';
import {
  AdminToolbar,
  AdminSearchInput,
  AdminFilterSelect,
  AdminTableWrap,
  AdminPagination,
  AdminBadge,
} from '../adminUi';
import { usePagination } from '../usePagination';
import RankBadge from './RankBadge';
import { getTimeRangeLabel } from './constants';
import { getShare, getTotal, sortByDesc } from './rankingUtils';
import { Panel, ShareBar, EmptyRow, SectionTitle, Note } from './analyticsUi';
import { fmt, CHART_COLORS } from './format';

const SOURCE_LABELS = {
  direct: 'Doğrudan',
  search: 'Arama',
  social: 'Sosyal Medya',
  referral: 'Başka site',
};

const SOURCE_TONES = {
  direct: 'gray',
  search: 'green',
  social: 'violet',
  referral: 'blue',
};

function MetricList({ items }) {
  const max = items[0]?.value || 1;
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.label}>
          <div className="mb-1 flex items-center justify-between gap-2 text-[13px]">
            <span className="flex min-w-0 items-center gap-2 font-medium text-charcoal-900">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.color }} />
              <span className="truncate">{item.label}</span>
            </span>
            <span className="shrink-0 font-bold tabular-nums text-charcoal-900">%{item.value}</span>
          </div>
          <ShareBar value={item.value} max={max} color={item.color} barWidth="w-full" />
        </li>
      ))}
    </ul>
  );
}

export default function AnalyticsTrafficSection({ analytics, timeRange, referrerStats = [] }) {
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('all');

  const deviceData = useMemo(() => {
    const raw = [
      { label: 'Masaüstü', value: analytics.deviceStats.desktop },
      { label: 'Mobil', value: analytics.deviceStats.mobile },
      { label: 'Tablet', value: analytics.deviceStats.tablet },
    ];
    return sortByDesc(raw, 'value').map((d, i) => ({ ...d, color: CHART_COLORS[i] }));
  }, [analytics.deviceStats]);

  const trafficData = useMemo(() => {
    const raw = [
      { label: 'Doğrudan', value: analytics.trafficSources.direct },
      { label: 'Arama', value: analytics.trafficSources.search },
      { label: 'Sosyal Medya', value: analytics.trafficSources.social },
      { label: 'Başka site', value: analytics.trafficSources.referral },
    ];
    return sortByDesc(raw, 'value').map((d, i) => ({ ...d, color: CHART_COLORS[i] }));
  }, [analytics.trafficSources]);

  const referrers = useMemo(
    () => sortByDesc(referrerStats || [], 'sessions').map((r, i) => ({ ...r, rank: i + 1 })),
    [referrerStats]
  );
  const referrerTotal = getTotal(referrers, 'sessions');
  const referrerMax = referrers[0]?.sessions || 1;

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    return referrers.filter(
      (r) =>
        (source === 'all' || r.source === source) &&
        (!q || String(r.host || '').toLocaleLowerCase('tr-TR').includes(q))
    );
  }, [referrers, query, source]);

  const pager = usePagination(filtered, { resetKey: `${query}|${source}` });

  const hasDeviceData = deviceData.some((d) => d.value > 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Cihaz dağılımı" icon={Monitor} description="Ziyaretler hangi cihazdan yapıldı">
          <div className="flex items-center gap-5">
            {hasDeviceData && (
              <div className="hidden shrink-0 sm:block">
                <Donut
                  data={deviceData}
                  size={104}
                  thickness={12}
                  centerLabel={deviceData[0].label}
                  centerValue={`%${deviceData[0].value}`}
                  showLegend={false}
                />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <MetricList items={deviceData} />
            </div>
          </div>
        </Panel>

        <Panel title="Trafik kaynakları" icon={Globe} description="Kaynaklara göre ziyaret dağılımı">
          <MetricList items={trafficData} />
        </Panel>
      </div>

      <div>
        <SectionTitle
          title="Nereden geldiler?"
          description="En çok ziyaret getiren siteler ve uygulamalar"
        />
        <div className="space-y-2">
          <AdminToolbar
            search={<AdminSearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Kaynak ara…" />}
            filters={
              <AdminFilterSelect value={source} onChange={(e) => setSource(e.target.value)} aria-label="Kaynak türü">
                <option value="all">Tüm kaynaklar</option>
                {Object.entries(SOURCE_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </AdminFilterSelect>
            }
            onClear={() => {
              setQuery('');
              setSource('all');
            }}
            hasActiveFilters={query !== '' || source !== 'all'}
            resultCount={filtered.length}
          />
          <AdminTableWrap footer={<AdminPagination {...pager} />}>
            <table>
              <thead>
                <tr>
                  <th className="w-12">#</th>
                  <th>Kaynak</th>
                  <th>Tür</th>
                  <th className="!text-right">Ziyaret</th>
                  <th className="hidden w-48 sm:table-cell">Pay</th>
                </tr>
              </thead>
              <tbody>
                {pager.items.length ? (
                  pager.items.map((item) => (
                    <tr key={`${item.host}-${item.source}-${item.rank}`}>
                      <td>
                        <RankBadge rank={item.rank} size="sm" />
                      </td>
                      <td className="max-w-0 w-full">
                        <span className="block truncate font-semibold">{item.host}</span>
                      </td>
                      <td>
                        <AdminBadge tone={SOURCE_TONES[item.source] || 'gray'}>
                          {SOURCE_LABELS[item.source] || item.source}
                        </AdminBadge>
                      </td>
                      <td className="text-right font-bold tabular-nums">{fmt(item.sessions)}</td>
                      <td className="hidden sm:table-cell">
                        <ShareBar value={item.sessions} max={referrerMax} share={getShare(item.sessions, referrerTotal)} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <EmptyRow colSpan={5}>{referrers.length ? 'Bu filtrede kaynak yok' : 'Henüz kaynak verisi yok'}</EmptyRow>
                )}
              </tbody>
            </table>
          </AdminTableWrap>
        </div>
      </div>

      <Note icon={Info}>
        Veriler {getTimeRangeLabel(timeRange)} içindeki ziyaretlere dayanır. &quot;Doğrudan&quot;: adresi yazan, yer
        iminden açan ya da kaynağı bildirilmeyen ziyaretler.
      </Note>
    </div>
  );
}
