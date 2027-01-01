/** Bilinen açılışlar: adı ekranda yazılır, bilgisayar da ilk hamlelerini buradan seçer (tekdüze oynamasın). */
const LINES: [string, string][] = [
  ['Şah piyonu açılışı', 'e2e4'],
  ['Vezir piyonu açılışı', 'd2d4'],
  ['İngiliz Açılışı', 'c2c4'],
  ['Réti Açılışı', 'g1f3'],
  ['Açık Oyun', 'e2e4 e7e5'],
  ['İtalyan Açılışı', 'e2e4 e7e5 g1f3 b8c6 f1c4'],
  ['Giuoco Piano', 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3'],
  ['İki At Savunması', 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3'],
  ['İspanyol Açılışı', 'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1'],
  ['İskoç Açılışı', 'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4'],
  ['Petrov Savunması', 'e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4'],
  ['Philidor Savunması', 'e2e4 e7e5 g1f3 d7d6'],
  ['Viyana Açılışı', 'e2e4 e7e5 b1c3'],
  ['Şah Gambiti', 'e2e4 e7e5 f2f4'],
  ['Sicilya Savunması', 'e2e4 c7c5'],
  ['Sicilya Savunması, Najdorf', 'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6'],
  ['Fransız Savunması', 'e2e4 e7e6 d2d4 d7d5'],
  ['Caro-Kann Savunması', 'e2e4 c7c6 d2d4 d7d5'],
  ['İskandinav Savunması', 'e2e4 d7d5 e4d5 d8d5 b1c3 d5a5'],
  ['Vezir Gambiti', 'd2d4 d7d5 c2c4'],
  ['Reddedilen Vezir Gambiti', 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7'],
  ['Slav Savunması', 'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6'],
  ['Kabul Edilen Vezir Gambiti', 'd2d4 d7d5 c2c4 d5c4'],
  ['Londra Sistemi', 'd2d4 d7d5 g1f3 g8f6 c1f4'],
  ['Şah Hint Savunması', 'd2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6'],
  ['Nimzo-Hint Savunması', 'd2d4 g8f6 c2c4 e7e6 b1c3 f8b4'],
  ['Hollanda Savunması', 'd2d4 f7f5'],
];

/** Oynanan hamlelerin adı: en uzun eşleşen açılış */
export function openingName(moves: string[]): string | null {
  const played = `${moves.join(' ')} `;
  let best: [string, string] | null = null;
  for (const line of LINES) if (played.startsWith(`${line[1]} `) && (!best || line[1].length > best[1].length)) best = line;
  return best?.[0] ?? null;
}

export function bookMove(moves: string[], random = Math.random): string | null {
  const played = moves.length ? `${moves.join(' ')} ` : '';
  const next = LINES.filter(([name, line]) => line.startsWith(played) && name !== 'Şah Gambiti' && name !== 'Hollanda Savunması').map(([, line]) => line.slice(played.length).split(' ')[0]).filter(Boolean);
  return next.length ? next[Math.floor(random() * next.length)] : null;
}
