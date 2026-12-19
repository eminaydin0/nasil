import { useMemo, useState } from 'react';
import { Search, Hash, Crown } from 'lucide-react';
import { AdminToolbar, AdminSearchInput, AdminTableWrap, AdminPagination } from '../adminUi';
import { usePagination } from '../usePagination';
import RankBadge from './RankBadge';
import { getShare, getTotal } from './rankingUtils';
import { StatStrip, ShareBar, EmptyRow } from './analyticsUi';
import { fmt } from './format';

export default function AnalyticsSearchSection({ searchStats }) {
  const [query, setQuery] = useState('');

  const sorted = useMemo(
    () => [...searchStats].sort((a, b) => b.count - a.count).map((item, i) => ({ ...item, rank: i + 1 })),
    [searchStats]
  );
  const total = getTotal(sorted, 'count');
  const max = sorted[0]?.count || 1;

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return sorted;
    return sorted.filter((s) => String(s.term).toLocaleLowerCase('tr-TR').includes(q));
  }, [sorted, query]);

  const pager = usePagination(filtered, { resetKey: query });

  const top = sorted[0];
  const strip = [
    { label: 'Toplam arama', icon: Search, value: fmt(total) },
    { label: 'Farklı terim', icon: Hash, value: fmt(sorted.length) },
    {
      label: 'En çok aranan',
      icon: Crown,
      value: top ? `“${top.term}”` : '—',
      sub: top ? `${fmt(top.count)} kez · %${getShare(top.count, total)}` : null,
    },
  ];

  return (
    <div className="space-y-4">
      <StatStrip items={strip} cols="grid-cols-2 lg:grid-cols-3 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1" />

      <AdminToolbar
        search={<AdminSearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Terim ara…" />}
        onClear={() => setQuery('')}
        hasActiveFilters={query !== ''}
        resultCount={filtered.length}
      />

      <AdminTableWrap footer={<AdminPagination {...pager} />}>
        <table>
          <thead>
            <tr>
              <th className="w-12">#</th>
              <th>Terim</th>
              <th className="!text-right">Arama</th>
              <th className="hidden w-48 sm:table-cell">Pay</th>
            </tr>
          </thead>
          <tbody>
            {pager.items.length ? (
              pager.items.map((item) => (
                <tr key={item.term}>
                  <td>
                    <RankBadge rank={item.rank} size="sm" />
                  </td>
                  <td className="max-w-0 w-full">
                    <p className="truncate font-semibold">&ldquo;{item.term}&rdquo;</p>
                  </td>
                  <td className="text-right font-bold tabular-nums">{fmt(item.count)}</td>
                  <td className="hidden sm:table-cell">
                    <ShareBar value={item.count} max={max} share={getShare(item.count, total)} />
                  </td>
                </tr>
              ))
            ) : (
              <EmptyRow colSpan={4}>
                {sorted.length
                  ? 'Aramaya uyan terim yok'
                  : 'Henüz arama verisi yok. Header veya oyunlar sayfasından yapılan aramalar burada görünür.'}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </AdminTableWrap>
    </div>
  );
}
