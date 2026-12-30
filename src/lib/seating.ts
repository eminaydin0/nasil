/** Kart masalarının koltuk düzeni (Dost Kazığı ve Pişti): kim nereye oturur, boş yerlere hangi bot gelir. */
export type Human = { id: string; name: string; kind: 'host' | 'remote' };
export type Sitter = { id: string | null; name: string; isBot: boolean };
/** Koltuk → oturanın kimliği; null: bot */
export type Order = (string | null)[];

const lower = (name: string) => name.toLocaleLowerCase('tr');

/** Seçilen düzeni masaya uydurur: yeri olmayan ya da yeni gelen ilk boş koltuğa oturur. */
export function arrange(order: Order, humans: Human[], size: number): Order {
  const ids = humans.map((h) => h.id);
  const seats: Order = Array.from({ length: size }, (_, i) => {
    const id = order[i];
    return id && ids.includes(id) && order.indexOf(id) === i ? id : null;
  });
  for (const id of ids) {
    const free = seats.indexOf(null);
    if (!seats.includes(id) && free >= 0) seats[free] = id;
  }
  return seats;
}

/** Koltuk sırasıyla masadakiler. Tek başına oynayanın adı "Sen"dir; bot, masadaki bir insanla adaş olmaz. */
export function seatPeople(order: Order, humans: Human[], size: number, botNames: string[]): Sitter[] {
  const names = new Map(humans.map((h, i) => [h.id, h.name.trim() || (humans.length === 1 ? 'Sen' : `Oyuncu ${i + 1}`)]));
  const taken = [...names.values()].map(lower);
  const bots = botNames.filter((name) => !taken.includes(lower(name)));
  return arrange(order, humans, size).map((id) => (id ? { id, name: names.get(id)!, isBot: false } : { id: null, name: bots.shift() ?? 'Bot', isBot: true }));
}

export function swapSeats(order: Order, a: number, b: number): Order {
  const next = [...order];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

/** Misafirin kendi isteği: yalnız botun yerine geçebilir; olmazsa düzen değişmez. */
export function sitDown(order: Order, id: string, seat: number): Order {
  const from = order.indexOf(id);
  return from >= 0 && order[seat] === null ? swapSeats(order, from, seat) : order;
}
