import { useMemo, useState } from 'react';
import { AdminToolbar, AdminSearchInput, AdminFilterSelect, AdminTableWrap, AdminPagination } from '../adminUi';
import { usePagination } from '../usePagination';
import RankBadge from './RankBadge';
import { ShareBar, EmptyRow, SectionTitle } from './analyticsUi';
import { sortByDesc } from './rankingUtils';
import { fmt, formatDuration } from './format';
import { pageLabel } from './visitFormat';

const SORTS = {
  visits: 'En çok ziyaret edilen',
  views: 'En çok açılan',
  time: 'En uzun kalınan',
  entries: 'En çok giriş yapılan',
  exits: 'En çok çıkılan',
};

export default function AnalyticsPageViewsSection({ pageViewStats, games, onOpenPage }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('visits');

  const sorted = useMemo(
    () =>
      sortByDesc(pageViewStats, sort).map((item, i) => ({ ...item, rank: i + 1, label: pageLabel(item.path, games) })),
    [pageViewStats, sort, games]
  );
  const max = sorted[0]?.[sort] || 1;

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return sorted;
    return sorted.filter((p) => `${p.label} ${p.path}`.toLocaleLowerCase('tr-TR').includes(q));
  }, [sorted, query]);

  const pager = usePagination(filtered, { resetKey: `${query}|${sort}` });

  return (
    <div>
      <SectionTitle
        title="Nereye, ne kadar girildi?"
        description="Ziyaret: sayfayı gören ziyaret sayısı · Açılma: aynı ziyarette tekrar açmalar dahil · Girenleri görmek için satıra tıkla"
      />
      <div className="space-y-2">
        <AdminToolbar
          search={
            <AdminSearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Sayfa adı veya yol ara…" />
          }
          filters={
            <AdminFilterSelect value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sıralama">
              {Object.entries(SORTS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </AdminFilterSelect>
          }
          onClear={() => setQuery('')}
          hasActiveFilters={query !== ''}
          resultCount={filtered.length}
        />

        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          <table>
            <thead>
              <tr>
                <th className="w-12">#</th>
                <th>Sayfa</th>
                <th className="!text-right">Ziyaret</th>
                <th className="hidden !text-right sm:table-cell">Açılma</th>
                <th className="!text-right">Kalma süresi</th>
                <th className="hidden !text-right md:table-cell" title="Siteye bu sayfadan başlayan ziyaret">
                  Buradan girdi
                </th>
                <th className="hidden !text-right md:table-cell" title="Siteden bu sayfada ayrılan ziyaret">
                  Burada çıktı
                </th>
              </tr>
            </thead>
            <tbody>
              {pager.items.length ? (
                pager.items.map((item) => (
                  <tr key={item.path} onClick={() => onOpenPage(item.path)} className="cursor-pointer">
                    <td>
                      <RankBadge rank={item.rank} size="sm" />
                    </td>
                    <td className="w-full max-w-0">
                      <button type="button" className="block w-full truncate text-left font-semibold" title={item.path}>
                        {item.label}
                      </button>
                      <ShareBar value={item[sort]} max={max} barWidth="w-full max-w-xs" className="mt-1" />
                    </td>
                    <td className="text-right font-bold tabular-nums">{fmt(item.visits)}</td>
                    <td className="hidden text-right tabular-nums text-warm-700 sm:table-cell">{fmt(item.views)}</td>
                    <td className="whitespace-nowrap text-right tabular-nums text-warm-700">{formatDuration(item.time)}</td>
                    <td className="hidden text-right tabular-nums text-warm-700 md:table-cell">{fmt(item.entries)}</td>
                    <td className="hidden text-right tabular-nums text-warm-700 md:table-cell">{fmt(item.exits)}</td>
                  </tr>
                ))
              ) : (
                <EmptyRow colSpan={7}>{sorted.length ? 'Aramaya uyan sayfa yok' : 'Bu dönemde ziyaret yok'}</EmptyRow>
              )}
            </tbody>
          </table>
        </AdminTableWrap>
      </div>
    </div>
  );
}
