import * as THREE from 'three';

/**
 * Kil gibi yoğrulan biçimler: uzaklık fonksiyonuyla (SDF) tarif edilir, "surface nets" ile ağa çevrilir.
 * Tornada yapılamayan parçalar (atın başı, filin yarığı) bununla çıkar; hazır model dosyası indirilmez.
 * sdf(x, y, z) < 0 cismin içidir. box: [[xmin, xmax], [ymin, ymax], [zmin, zmax]]
 */
export function meshFromSdf(sdf, box, step) {
  const [nx, ny, nz] = box.map(([a, b]) => Math.ceil((b - a) / step) + 1);
  const at = (i, j, k) => i + nx * (j + ny * k);
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k += 1)
    for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) field[at(i, j, k)] = sdf(box[0][0] + i * step, box[1][0] + j * step, box[2][0] + k * step);

  const index = new Int32Array(field.length).fill(-1);
  const points = [];
  const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const edges = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k += 1)
    for (let j = 0; j < ny - 1; j += 1)
      for (let i = 0; i < nx - 1; i += 1) {
        const base = at(i, j, k);
        let n = 0;
        let [x, y, z] = [0, 0, 0];
        for (const [a, b] of edges) {
          const va = field[base + corner[a]];
          const vb = field[base + corner[b]];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          x += (a & 1) + t * ((b & 1) - (a & 1));
          y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1));
          z += (a >> 2) + t * ((b >> 2) - (a >> 2));
          n += 1;
        }
        if (!n) continue;
        index[base] = points.length / 3;
        points.push(box[0][0] + (i + x / n) * step, box[1][0] + (j + y / n) * step, box[2][0] + (k + z / n) * step);
      }

  const faces = [];
  const strides = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k += 1)
    for (let j = 1; j < ny - 1; j += 1)
      for (let i = 1; i < nx - 1; i += 1) {
        const o = at(i, j, k);
        for (let axis = 0; axis < 3; axis += 1) {
          const inside = field[o] < 0;
          if (inside === field[o + strides[axis]] < 0) continue;
          const u = strides[(axis + 1) % 3];
          const v = strides[(axis + 2) % 3];
          const [a, b, c, d] = [index[o - u - v], index[o - v], index[o], index[o - u]];
          if (inside) faces.push(a, b, c, a, c, d);
          else faces.push(a, c, b, a, d, c);
        }
      }

  // Normaller ağdan değil doğrudan biçimden alınır: düşük çözünürlükte bile pürüzsüz ışık verir
  const normals = new Float32Array(points.length);
  const uv = new Float32Array((points.length / 3) * 2);
  const h = step * 0.6;
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = [points[i], points[i + 1], points[i + 2]];
    const g = [sdf(x + h, y, z) - sdf(x - h, y, z), sdf(x, y + h, z) - sdf(x, y - h, z), sdf(x, y, z + h) - sdf(x, y, z - h)];
    const len = Math.hypot(...g) || 1;
    for (let a = 0; a < 3; a += 1) normals[i + a] = g[a] / len;
    uv[(i / 3) * 2] = 0.5 + z * 0.9 + x * 0.45;
    uv[(i / 3) * 2 + 1] = y * 0.8;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  return geometry;
}

/** İki biçimi yumuşak birleştirir / çıkarır; k geçişin genişliği. */
export const blend = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const carve = (a, b, k) => -blend(-a, b, k);

/** Kapalı çokgene işaretli uzaklık (içi eksi) */
export function polygonSdf(points) {
  const n = points.length;
  return (x, y) => {
    let best = Infinity;
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
      const [ax, ay] = points[i];
      const [bx, by] = points[j];
      const ex = bx - ax;
      const ey = by - ay;
      const wx = x - ax;
      const wy = y - ay;
      const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
      const dx = wx - ex * t;
      const dy = wy - ey * t;
      best = Math.min(best, dx * dx + dy * dy);
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return (inside ? -1 : 1) * Math.sqrt(best);
  };
}
