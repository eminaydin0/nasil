import { useMemo, useState } from 'react';
import { Eye, LayoutGrid, Crown } from 'lucide-react';
import { AdminToolbar, AdminSearchInput, AdminTableWrap, AdminPagination } from '../adminUi';
import { usePagination } from '../usePagination';
import RankBadge from './RankBadge';
import { getShare, getTotal } from './rankingUtils';
import { StatStrip, ShareBar, EmptyRow } from './analyticsUi';
import { fmt } from './format';

export default function AnalyticsPageViewsSection({ pageViewStats }) {
  const [query, setQuery] = useState('');

  const sorted = useMemo(
    () => [...pageViewStats].sort((a, b) => b.views - a.views).map((item, i) => ({ ...item, rank: i + 1 })),
    [pageViewStats]
  );

  const totalViews = getTotal(sorted, 'views');
  const maxViews = sorted[0]?.views || 1;

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return sorted;
    return sorted.filter((p) => `${p.label} ${p.path}`.toLocaleLowerCase('tr-TR').includes(q));
  }, [sorted, query]);

  const pager = usePagination(filtered, { resetKey: query });

  const top = sorted[0];
  const strip = [
    { label: 'Toplam görüntülenme', icon: Eye, value: fmt(totalViews) },
    { label: 'Farklı sayfa', icon: LayoutGrid, value: fmt(sorted.length) },
    {
      label: 'En çok görüntülenen',
      icon: Crown,
      value: top ? top.label : '—',
      sub: top ? `${fmt(top.views)} · toplam trafiğin %${getShare(top.views, totalViews)}'i` : null,
      title: top?.path,
    },
  ];

  return (
    <div className="space-y-4">
      <StatStrip items={strip} cols="grid-cols-2 lg:grid-cols-3 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1" />

      <AdminToolbar
        search={
          <AdminSearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Sayfa adı veya yol ara…" />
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
              <th className="!text-right">Görüntülenme</th>
              <th className="hidden w-48 sm:table-cell">Pay</th>
            </tr>
          </thead>
          <tbody>
            {pager.items.length ? (
              pager.items.map((item) => (
                <tr key={item.path}>
                  <td>
                    <RankBadge rank={item.rank} size="sm" />
                  </td>
                  <td className="max-w-0 w-full">
                    <p className="truncate font-semibold">{item.label}</p>
                    <p className="truncate text-[11px] text-warm-400">{item.path}</p>
                  </td>
                  <td className="text-right font-bold tabular-nums">{fmt(item.views)}</td>
                  <td className="hidden sm:table-cell">
                    <ShareBar value={item.views} max={maxViews} share={getShare(item.views, totalViews)} />
                  </td>
                </tr>
              ))
            ) : (
              <EmptyRow colSpan={4}>
                {sorted.length ? 'Aramaya uyan sayfa yok' : 'Henüz sayfa görüntülenme verisi yok'}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </AdminTableWrap>
    </div>
  );
}
