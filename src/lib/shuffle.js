/** Tarafsız karıştırma (Fisher–Yates). Asıl listeyi değiştirmez. */
export function shuffle(list, rng = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** İsimleri takımlara dağıtır; artan kişiler ilk takımlara gider. */
export function splitTeams(names, count, rng = Math.random) {
  const teams = Array.from({ length: count }, () => []);
  shuffle(names, rng).forEach((name, i) => teams[i % count].push(name));
  return teams;
}

/** "Ali, Ayşe\nCan" → ['Ali', 'Ayşe', 'Can'] */
export function splitNames(text, max = 60) {
  return String(text || '')
    .split(/[\n,;]+/)
    .map((part) => part.replace(/\s+/g, ' ').trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, max);
}
