import { useMemo, useState } from 'react';

const SIZE_KEY = 'adminPageSize';

function savedSize(fallback) {
  try {
    const n = Number(localStorage.getItem(SIZE_KEY));
    return [10, 20, 50, 100].includes(n) ? n : fallback;
  } catch {
    return fallback;
  }
}

/**
 * İstemci tarafı sayfalama. Liste ya da `resetKey` (ör. arama + filtreler) değişince 1. sayfaya döner.
 * Sayfa boyutu tüm admin tablolarında ortaktır ve hatırlanır.
 *
 *   const pager = usePagination(filtered, { resetKey: `${search}|${status}` });
 *   pager.items.map(...)            // yalnız bu sayfanın satırları
 *   <AdminPagination {...pager} />  // alt çubuk
 */
export function usePagination(list, { pageSize: initialSize = 20, resetKey = '' } = {}) {
  const rows = useMemo(() => list || [], [list]);
  const [pageSize, setPageSizeState] = useState(() => savedSize(initialSize));
  const [state, setState] = useState({ page: 1, key: resetKey });

  // Filtre değişti: render sırasında sıfırla (effect'e gerek yok)
  let page = state.page;
  if (state.key !== resetKey) {
    page = 1;
    setState({ page: 1, key: resetKey });
  }

  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pageCount);
  const items = useMemo(
    () => rows.slice((current - 1) * pageSize, current * pageSize),
    [rows, current, pageSize]
  );

  const setPage = (next) => setState((s) => ({ ...s, page: Math.max(1, Math.min(next, pageCount)) }));
  const setPageSize = (size) => {
    setPageSizeState(size);
    setState((s) => ({ ...s, page: 1 }));
    try {
      localStorage.setItem(SIZE_KEY, String(size));
    } catch {
      /* gizli sekme */
    }
  };

  return { items, page: current, pageCount, pageSize, total, setPage, setPageSize };
}
