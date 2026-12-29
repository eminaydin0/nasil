/** Zar masasının hesapları: hangi yüz üstte, masa ne kadar geniş. Saf fonksiyonlar (three'ye bağlı değil). */

/** Küpün yüz sırası (+x, -x, +y, -y, +z, -z) ve o yüzdeki sayı; karşılıklı yüzler 7 eder. */
export const FACES = [1, 6, 2, 5, 3, 4];
const NORMALS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

/** Masanın yarı derinliği (dünya birimi). */
export const DEPTH = 3.6;

/** q ile döndürülmüş v vektörünün y bileşeni. */
function rotatedY([vx, vy, vz], { x, y, z, w }) {
  return 2 * (x * y + w * z) * vx + (1 - 2 * (x * x + z * z)) * vy + 2 * (y * z - w * x) * vz;
}

/** Üstte kalan yüz. flat 1'e yakınsa zar düz duruyor, düşükse bir yere yaslanmış. */
export function topFace(quaternion) {
  let best = 0;
  let flat = -Infinity;
  NORMALS.forEach((normal, i) => {
    const up = rotatedY(normal, quaternion);
    if (up > flat) {
      flat = up;
      best = i;
    }
  });
  return { value: FACES[best], flat };
}

const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const S = Math.SQRT1_2;
// Her yüzü yukarı çeviren dönüş [x, y, z, w]
const UP = {
  1: [0, 0, S, S],
  6: [0, 0, -S, S],
  2: [0, 0, 0, 1],
  5: [1, 0, 0, 0],
  3: [-S, 0, 0, S],
  4: [S, 0, 0, S],
};

/** value yüzü üstte olacak biçimde, kendi ekseninde yaw kadar çevrilmiş duruş: [x, y, z, w]. */
export function uprightFor(value, yaw = 0) {
  const spin = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
  return mul(spin, UP[value] || UP[1]);
}

/** Ekran oranına göre kamera yüksekliği ve duvarların yeri. Dar ekranda masa daralır ama zarlara yer kalır. */
export function layoutFor(aspect, fovDeg) {
  const tan = Math.tan((fovDeg * Math.PI) / 360);
  const width = Math.max(2.6, Math.min(7.5, DEPTH * aspect));
  const height = Math.max(DEPTH / tan, width / (tan * aspect)) * 1.04;
  return { height, half: { w: width * 0.92, d: DEPTH * 0.86 } };
}
