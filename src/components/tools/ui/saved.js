import { readStored } from './storage';

/** Yarım kalan oyunların kayıt adları; araçlar sayfasındaki "Devam et" de buradan okur. */
export const padKey = (variant) => `kuraline_yazboz_${variant}_v1`;
export const TOMBALA_KEY = 'kuraline_tombala_oyun_v2';
export const ISH_KEY = 'kuraline_ish_oda_v1';
export const DOST_KEY = 'kuraline_dost_kazigi_v1';
export const PISTI_KEY = 'kuraline_pisti_v1';
export const BATAK_KEY = 'kuraline_batak_v1';
export const SATRANC_KEY = 'kuraline_satranc_v1';
export const MASA_KEY = 'kuraline_masa_v1';

const PADS = [
  { variant: '101', id: '101-yazboz' },
  { variant: 'okey', id: 'okey-sayaci' },
  { variant: 'batak', id: 'batak-yazboz' },
  { variant: 'skor', id: 'skor-tablosu' },
];

/** [{ id, detail }] — araç kimliği ve "Emin, Ayşe · 4. el" gibi kısa bilgi */
export function activeGames() {
  const out = PADS.flatMap(({ variant, id }) => {
    const pad = readStored(padKey(variant), null);
    if (pad?.phase !== 'play' || !pad.rounds?.length) return [];
    const names = (pad.names || []).map((n) => n?.trim()).filter(Boolean).slice(0, 4).join(', ');
    return [{ id, detail: [names, `${pad.rounds.length} satır yazıldı`].filter(Boolean).join(' · ') }];
  });
  const tombala = readStored(TOMBALA_KEY, null);
  if (tombala?.phase === 'play' && tombala.drawn?.length) out.push({ id: 'tombala', detail: `${tombala.drawn.length} sayı çekildi` });
  return out;
}
