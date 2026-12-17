import { useState } from 'react';
import { readStored, writeStored } from '../ui/storage';

const KEY = 'kuraline_ish_taslak_v1';

/** Yazılmakta olan cevaplar; tur ortasında sayfa yenilenirse kaybolmaz. */
export function useDraft(table) {
  const round = table ? `${table.room}-${table.round}` : '';
  const [draft, setDraft] = useState(() => readStored(KEY, null) || { round: '', values: [] });
  const values = draft.round === round ? draft.values : [];
  const setValues = (next) => {
    const value = { round, values: next };
    setDraft(value);
    writeStored(KEY, value);
  };
  return [values, setValues];
}
