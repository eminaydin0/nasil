import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BISHOP_HEAD, CROSS, KNIGHT_BASE, KNIGHT_OUTLINE, PROFILES } from './profiles';
import { blend, carve, meshFromSdf, polygonSdf } from './mesher';
import { smoothLoop } from './curve';

const lathe = (profile) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), 56);
const ball = (x, y, z, r) => new THREE.SphereGeometry(r, 14, 10).translate(x, y, z);
const ellipsoid = (x, y, z, rx, ry, rz) => {
  const k = Math.hypot(x / rx, y / ry, z / rz);
  return (k - 1) * Math.min(rx, ry, rz);
};

/** Kalenin mazgalları: tepedeki halkadan altı diş */
function battlements() {
  return Array.from({ length: 6 }, (_, i) => {
    const gap = 0.2;
    const from = (i / 6) * Math.PI * 2 + gap / 2;
    const to = ((i + 1) / 6) * Math.PI * 2 - gap / 2;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 0.238, from, to, false);
    shape.absarc(0, 0, 0.172, to, from, true);
    return new THREE.ExtrudeGeometry(shape, { depth: 0.075, bevelEnabled: true, bevelSize: 0.011, bevelThickness: 0.011, bevelSegments: 2, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(0, 0.768, 0);
  });
}

/** Filin başlığı: badem biçimli, eğik yarığı oyulmuş */
function mitre() {
  const sdf = (x, y, z) => {
    const r = Math.hypot(x, z);
    const h = y - BISHOP_HEAD;
    const body = ellipsoid(x, h, z, 0.147, 0.185 + Math.max(0, h) * 0.12, 0.147);
    const cut = Math.max(Math.abs((x - 0.075) * 0.82 - (h - 0.06) * 0.57) - 0.014, 0.012 - x, r - 0.3);
    return blend(carve(body, cut, 0.012), Math.hypot(r, h - 0.215) - 0.044, 0.02);
  };
  return meshFromSdf(sdf, [[-0.18, 0.18], [0.64, 1.16], [-0.18, 0.18]], 0.0115);
}

/** At: yandan görünüş kesindir, kalınlık yere göre değişir; göz, çene, yele ve burun deliği oyulur. */
function horse() {
  const outline = polygonSdf(smoothLoop(KNIGHT_OUTLINE, 110));
  const mane = [[-0.03, 0.95], [-0.1, 0.84], [-0.165, 0.72], [-0.205, 0.58], [-0.205, 0.44]];
  const spine = smoothLoop([...mane, [-0.13, 0.44], [-0.11, 0.6], [-0.07, 0.74], [0.0, 0.88]], 60);
  const maneArea = polygonSdf(spine);
  const sdf = (x, y, z) => {
    const side = Math.abs(z);
    const d = outline(x, y);
    // Boyun dolgun, burun ince, kulaklar çok ince
    const snout = THREE.MathUtils.smoothstep(x, 0.04, 0.27);
    const ears = THREE.MathUtils.smoothstep(y, 0.9, 1.03);
    const chest = 1 - THREE.MathUtils.smoothstep(y, 0.27, 0.55);
    const half = (0.135 - snout * 0.05 + chest * 0.05) * (1 - ears * 0.32);
    const round = 0.11 * (1 - ears * 0.55);
    // Yuvarlak kenarlı kalıp: kenara yaklaştıkça yüzey içeri döner
    const ax = Math.max(d + round, 0);
    const az = Math.max(side - half + round, 0);
    let s = Math.min(Math.max(d + round, side - half + round), 0) + Math.hypot(ax, az) - round;
    s = blend(s, ellipsoid(x - 0.085, y - 0.69, side - 0.06, 0.105, 0.105, 0.075), 0.05); // yanak
    s = blend(s, ellipsoid(x - 0.1, y - 0.835, side - 0.083, 0.05, 0.026, 0.026), 0.03); // kaş
    s = carve(s, ellipsoid(x - 0.112, y - 0.8, side - 0.118, 0.034, 0.022, 0.03), 0.014); // göz çukuru
    s = blend(s, Math.hypot(x - 0.11, y - 0.8, side - 0.098) - 0.018, 0.005); // göz
    s = carve(s, ellipsoid(x - 0.279, y - 0.618, side - 0.085, 0.018, 0.013, 0.025), 0.012); // burun deliği
    const mouth = Math.hypot(Math.max(0, 0.2 - x), (y - 0.57) - (x - 0.25) * 0.28) - 0.007;
    s = carve(s, Math.max(mouth, 0.05 - side), 0.01); // ağız
    s = carve(s, Math.hypot(x - 0.004, (y - 1.0) * 0.45, side - 0.1) - 0.018, 0.02); // kulak içi
    s = carve(s, Math.max(Math.hypot(x - 0.0, y - 1.03, 0) - 0.085, side - 0.014), 0.03); // iki kulağın arası
    // Yele: sırttan boyuna inen telkâri oluklar
    const m = maneArea(x, y);
    if (m < 0.02) s -= 0.012 * THREE.MathUtils.smoothstep(-m, -0.02, 0.02) * (0.35 + 0.65 * Math.abs(Math.sin((y * 1.0 + x * 0.62) * 34)));
    return Math.max(s, 0.25 - y);
  };
  return meshFromSdf(sdf, [[-0.28, 0.36], [0.235, 1.1], [-0.22, 0.22]], 0.0125);
}

function cross() {
  const shape = new THREE.Shape(CROSS.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.036, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }).translate(0, 1.418, -0.018);
}

const crown = () => Array.from({ length: 9 }, (_, i) => ball(Math.cos((i / 9) * Math.PI * 2) * 0.192, 1.196, Math.sin((i / 9) * Math.PI * 2) * 0.192, 0.029));

const join = (parts) => {
  const merged = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  parts.forEach((g) => g.dispose());
  return merged;
};

/** Altı taşın geometrisi; her biri iki renk için de kullanılır. Atın burnu +x yönündedir. */
export function createPieceGeometries() {
  return {
    p: lathe(PROFILES.p),
    r: join([lathe(PROFILES.r), ...battlements()]),
    n: join([lathe(KNIGHT_BASE), horse()]),
    b: join([lathe(PROFILES.b), mitre()]),
    q: join([lathe(PROFILES.q), ...crown()]),
    k: join([lathe(PROFILES.k), cross()]),
  };
}

export const HEIGHTS = { p: 0.8, r: 0.85, n: 1.07, b: 1.12, q: 1.35, k: 1.58 };
