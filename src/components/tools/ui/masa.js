import { createContext, useContext, useEffect, useRef } from 'react';
import { readStored } from './storage';

/**
 * Ortak masanın (/masa) oyunlara verdiği bağlam. Oyun kendi sayfasında açıldıysa null'dur ve hiçbir şey değişmez.
 * { code, host, me, name, people: { [id]: { name, color } }, chat, voice, lockChat, open, leave, report }
 */
/** @type {import('react').Context<any>} */
export const MasaContext = createContext(null);
export const useMasa = () => useContext(MasaContext);

/** Masadaki oyun, tek başına oynanan oyunun kaydını bozmasın diye ayrı adla saklanır. */
export const storeKey = (key, masa) => (masa ? `${key}_masa` : key);

/** Kayıtlı oyun; başka bir masadan kalmaysa okunmaz. */
export function savedGame(key, masa) {
  const saved = readStored(storeKey(key, masa), null);
  return masa && saved?.room !== masa.code ? null : saved;
}

/** Oyunun masasını ortak masaya bağlar: kod ve masayı kuranın adı hazır gelir. */
export function atMasa(table, masa) {
  if (!masa) return table;
  const named = (list) => list.map((p) => (p.id === masa.me ? { ...p, name: masa.name } : p));
  return {
    ...table,
    room: masa.code,
    ...(table.humans ? { humans: named(table.humans) } : null),
    ...(table.players ? { players: named(table.players) } : null),
    ...(table.host ? { host: { ...table.host, name: masa.name } } : null),
  };
}

/** Ortak masadan kalkan, açık oyundan da kalkar. remotes: telefondan katılanların kimlikleri */
export function useMasaSeats(masa, remotes, onGone) {
  const gone = masa ? remotes.filter((id) => !masa.people[id]).join() : '';
  const act = useRef(onGone);
  useEffect(() => {
    act.current = onGone;
  });
  useEffect(() => {
    if (gone) gone.split(',').forEach((id) => act.current(id));
  }, [gone]);
}
