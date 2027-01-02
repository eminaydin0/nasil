/**
 * Ortak masa: bir grup, bir kod, bir defter. Oyun değişir, masa kalır.
 * Masayı kuran telefonda yaşar; diğerlerine olduğu gibi yayınlanır (gizli bilgi yok).
 * Oyunların kendi kuralı ve kendi kanalı vardır; burası yalnız kimin oturduğunu, hangi oyunun açık olduğunu ve kazananları tutar.
 */
export const MASA_PATH = '/masa';
export const MAX_PEOPLE = 8;
const KEEP_LOG = 60;

/** max: aynı anda oynayabilen kişi; fazlası sırasını bekler */
export const GAMES = [
  { id: 'batak', name: 'Batak', max: 4 },
  { id: 'pisti', name: 'Pişti', max: 4 },
  { id: 'ish', name: 'İsim Şehir', max: 8 },
  { id: 'satranc', name: 'Satranç', max: 2 },
  { id: 'dost-kazigi', name: 'Dost Kazığı', max: 4 },
  { id: 'tombala', name: 'Tombala', max: 8 },
];
export const gameOf = (id) => GAMES.find((g) => g.id === id) || null;
export const sizeText = ({ max }) => (max === 2 ? '2 kişi' : max >= 8 ? 'Herkes' : `2-${max} kişi`);

export const MASA_SEO = {
  title: 'Masa Kur: Arkadaşlarınla Online Oyun Masası',
  description: 'Masanı kur, bağlantıyı gruba at. Batak, Pişti, satranç, İsim Şehir ve tombala aynı masada; oyun değişir, sesli sohbet ve defter kalır. Üyelik yok.',
  keywords: 'arkadaşlarla online oyun, online oyun masası, sesli batak, grup oyunları online, arkadaşınla oyna, üyeliksiz online oyun',
};
export const MASA_TEXT = {
  intro: 'Bir kez toplanın, bütün gece oynayın. Masayı bir kişi kurar, bağlantıyı gruba atar; diğerleri adını yazıp oturur.',
  points: [
    'Oyun değişince kimse kalkmaz: Batak biter, İsim Şehir başlar, herkes yerindedir.',
    'Sesli ve yazılı sohbet oyunlar arasında kesilmez.',
    'Masanın defteri kim kaç oyun kazandı yazar. Ertesi gün aynı masada kaldığı yerden sürer.',
  ],
};

const cleanName = (name) => String(name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
const isText = (v) => typeof v === 'string' && v.length > 0;

export const newMasa = (hostId, name, code) => ({ code, game: null, people: [{ id: hostId, name: cleanName(name) }], wishes: {}, names: {}, wins: {}, played: {}, log: [] });

/** Kayıttan ya da odadan gelen masa; bozuksa null. */
export function readMasa(raw) {
  if (!raw || typeof raw !== 'object' || !/^[A-Z0-9]{5}$/.test(raw.code) || !Array.isArray(raw.people)) return null;
  const people = raw.people.filter((p) => p && isText(p.id)).slice(0, MAX_PEOPLE).map((p) => ({ id: p.id, name: cleanName(p.name) }));
  if (!people.length) return null;
  const counts = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, n]) => Number.isInteger(n) && n > 0));
  const texts = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => isText(v)).map(([k, v]) => [k, v.slice(0, 20)]));
  return {
    code: raw.code,
    game: gameOf(raw.game) ? raw.game : null,
    people,
    wishes: Object.fromEntries(Object.entries(texts(raw.wishes)).filter(([, g]) => gameOf(g))),
    names: texts(raw.names),
    wins: counts(raw.wins),
    played: counts(raw.played),
    log: (Array.isArray(raw.log) ? raw.log : []).filter((l) => l && isText(l.key) && gameOf(l.game) && Array.isArray(l.winners)).slice(-KEEP_LOG),
  };
}

export function masaReducer(m, a) {
  switch (a.type) {
    case 'open':
      return a.masa;
    case 'join': {
      const name = cleanName(a.name);
      if (!m || !name || !isText(a.id)) return m;
      const found = m.people.find((p) => p.id === a.id);
      if (found) return found.name === name ? m : { ...m, people: m.people.map((p) => (p === found ? { ...p, name } : p)) };
      if (m.people.length >= MAX_PEOPLE) return m;
      return { ...m, people: [...m.people, { id: a.id, name }] };
    }
    case 'leave': {
      // İlk sıradaki masayı kurandır, çıkarılamaz
      if (!m || m.people.findIndex((p) => p.id === a.id) < 1) return m;
      const { [a.id]: _, ...wishes } = m.wishes;
      return { ...m, people: m.people.filter((p) => p.id !== a.id), wishes };
    }
    case 'pick':
      return a.game === null || gameOf(a.game) ? { ...m, game: a.game, wishes: {} } : m;
    case 'wish': {
      if (!gameOf(a.game) || !m.people.some((p) => p.id === a.id)) return m;
      const { [a.id]: old, ...rest } = m.wishes;
      return { ...m, wishes: old === a.game ? rest : { ...rest, [a.id]: a.game } };
    }
    case 'result': {
      // Aynı maç iki kez yazılmaz; masadan en az iki kişi oynadıysa sayılır
      const players = m.people.filter((p) => a.players.includes(p.id));
      if (!gameOf(a.game) || players.length < 2 || m.log.some((l) => l.key === a.key)) return m;
      const won = players.filter((p) => a.winners.includes(p.id));
      const plus = (o, list) => list.reduce((out, p) => ({ ...out, [p.id]: (out[p.id] || 0) + 1 }), o);
      return {
        ...m,
        names: { ...m.names, ...Object.fromEntries(players.map((p) => [p.id, p.name])) },
        wins: plus(m.wins, won),
        played: plus(m.played, players),
        log: [...m.log, { key: a.key, game: a.game, at: a.at, winners: won.map((p) => p.name), draw: !a.winners.length }].slice(-KEEP_LOG),
      };
    }
    case 'clear':
      return { ...m, names: {}, wins: {}, played: {}, log: [] };
    default:
      return m;
  }
}

/** Defter satırları: önce çok kazanan, eşitse az oynayan. Masada olmayan ama oynamış olanlar da yazılıdır. */
export function ledger(m) {
  const ids = [...new Set([...m.people.map((p) => p.id), ...Object.keys(m.played)])];
  return ids
    .map((id) => ({ id, name: m.people.find((p) => p.id === id)?.name || m.names[id] || 'Oyuncu', wins: m.wins[id] || 0, played: m.played[id] || 0 }))
    .sort((a, b) => b.wins - a.wins || a.played - b.played);
}

/**
 * Kazanan koltuklarda oturanlar. totals takım ya da kişi başına puandır; koltuk i, i % takım sayısı takımındadır.
 * Bot koltuğu null'dur. Kazanan yalnız botsa 'bot' döner ki oyun berabere sanılmasın.
 */
export function winnersOf(totals, seats, { lowest = false } = {}) {
  const best = lowest ? Math.min(...totals) : Math.max(...totals);
  return seats.flatMap((id, i) => (totals[i % totals.length] === best ? [id || 'bot'] : []));
}
