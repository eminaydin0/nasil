/** "Ne oynasak?": oyuncu sayısı ve eldeki malzemeye göre oyun önerir. Saf fonksiyonlar. */

export const MAX_PEOPLE = 12;

/** Elde ne var? Her seçenek bir ya da birkaç kategoriye denk gelir. */
export const KITS = [
  { id: 'deste', label: 'İskambil destesi', categories: ['Kağıt Oyunları'] },
  { id: 'okey', label: 'Okey, tavla, satranç', categories: ['Masa Oyunları', 'Zeka Oyunları'] },
  { id: 'kutu', label: 'Kutu oyunu', categories: ['Kutu Oyunları'] },
  { id: 'hic', label: 'Hiçbir şey yok', categories: ['Geleneksel Oyunlar', 'Zeka Oyunları'] },
  { id: 'ekran', label: 'Bilgisayar ya da konsol', categories: ['PC Oyunları', 'Konsol Oyunları', 'Mobil Oyunlar'] },
];

/** "2-4 kişi", "3+ kişi", "5v5 çevrimiçi", "Tek oyunculu" → [en az, en çok]. Okunamayan yazı herkese uyar. */
export function playerRange(value) {
  const text = String(value || '').toLocaleLowerCase('tr').replace(/[–—]/g, '-');
  const versus = text.match(/(\d+)\s*v\s*(\d+)/);
  if (versus) return [2, Number(versus[1]) + Number(versus[2])];
  const range = text.match(/(\d+)\s*-\s*(\d+)/);
  if (range) return [Number(range[1]), Number(range[2])];
  const plus = text.match(/(\d+)\s*\+/);
  if (plus) return [Number(plus[1]), 99];
  const numbers = (text.match(/\d+/g) || []).map(Number);
  if (text.includes('tek oyunculu')) return [1, Math.max(1, ...numbers)];
  if (numbers.length === 1) return /oyuncu/.test(text) && numbers[0] > 12 ? [1, numbers[0]] : [numbers[0], numbers[0]];
  if (numbers.length > 1) return [Math.min(...numbers), Math.max(...numbers)];
  return [1, 99];
}

/** Kaç kişi oynayabilir? Sayı sınırdaysa "12 ve üstü" sayılır. */
export function fitsPeople(game, people) {
  const [min, max] = playerRange(game.players);
  return people >= MAX_PEOPLE ? max >= MAX_PEOPLE : people >= min && people <= max;
}

export function findGames(games, { people, kit }) {
  const categories = KITS.find((k) => k.id === kit)?.categories;
  return games.filter((game) => (!categories || categories.includes(game.category)) && fitsPeople(game, people));
}
