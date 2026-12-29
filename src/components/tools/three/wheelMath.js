/** Çarkın hesapları: hangi dilim okun altında, çiviler nerede, hız nasıl düşer. Saf fonksiyonlar. */

export const TAU = Math.PI * 2;

/** Çark saat yönünde angle (radyan) döndüğünde, tepedeki okun gösterdiği dilim. */
export function sliceAt(angle, count) {
  if (count < 1) return -1;
  const turn = (((-angle % TAU) + TAU) % TAU) / TAU;
  return Math.min(count - 1, Math.floor(turn * count));
}

/** Çivi sayısı: dilim sınırlarına denk gelir, az dilimde araya da çivi girer ki tıkırtı seyrelmesin. */
export function pegCount(count) {
  if (count < 2) return 0;
  return count * Math.max(1, Math.round(12 / count));
}

/**
 * Çarkı dt kadar ilerletir. Sürtünme hızı düşürür; her çivi biraz daha yavaşlatır.
 * Çark bir çiviyi aşacak hızı bulamazsa geri seker: son andaki "geçti mi?" gerilimi buradan gelir.
 * Dönen: { angle, speed, ticks } (ticks: bu adımda geçilen çivi sayısı; sekmede -1).
 */
export function stepWheel({ angle, speed, bounced = false }, dt, pegs) {
  if (speed === 0) return { angle, speed, ticks: 0, bounced: false };
  const dir = Math.sign(speed);
  let next = speed - (0.42 * speed + 1.15 * dir) * dt;
  if (Math.sign(next) !== dir) next = 0;
  let moved = angle + next * dt;
  let ticks = 0;
  if (pegs > 0) {
    const gap = TAU / pegs;
    const before = Math.floor(angle / gap);
    const after = Math.floor(moved / gap);
    if (before !== after) {
      if (Math.abs(next) < 0.62 && Math.sign(speed) === dir && !bounced) {
        // Çiviyi aşamadı: çivinin hemen önünde kalır, ters yöne hafifçe seker
        const edge = (dir > 0 ? after : before) * gap;
        moved = edge - dir * 0.01;
        // Dilin yayı çarkı geri iter: çark çizginin üstünde değil, dilimin içinde durur
        next = -dir * Math.min(0.75, 0.42 + Math.abs(next) * 0.4);
        ticks = -1;
        bounced = true;
      } else {
        ticks = Math.abs(after - before);
        next -= dir * Math.min(Math.abs(next) * 0.5, 0.1 * ticks);
      }
    }
  }
  if (Math.abs(next) < 0.035 && ticks === 0) next = 0;
  // Geri seken çark ikinci kez sekmez; arkadaki çiviye değerse orada kalır
  if (bounced && ticks > 0) {
    moved = angle;
    next = 0;
    ticks = 0;
  }
  return { angle: moved, speed: next, ticks, bounced: next === 0 ? false : bounced };
}
