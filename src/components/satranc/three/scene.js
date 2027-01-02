import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createPieceGeometries, HEIGHTS } from './pieces';
import { boardTexture, discTexture, pieceTexture, plainTexture } from './textures';
import { THEMES } from './themes';

/**
 * Satranç sahnesi. React'i bilmez; Board3D.jsx kurar ve yönlendirir.
 * Yalnız bir şey değişince çizer (hareket, kamera, boyut): masada bekleyen telefon ısınmaz.
 *
 * Koordinat: a1 karesi (-3.5, 0, 3.5), h8 (3.5, 0, -3.5). Beyaz +z tarafında oturur.
 */
const FRAME = 9.3; // çerçeve dahil tahta kenarı
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t) => 1 - (1 - t) ** 3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
export const squareXZ = (sq) => [sq.charCodeAt(0) - 97 - 3.5, 3.5 - (Number(sq[1]) - 1)];
const squareAt = (x, z) => {
  const c = Math.floor(x + 4);
  const r = Math.floor(4 - z);
  return c < 0 || c > 7 || r < 0 || r > 7 ? null : 'abcdefgh'[c] + (r + 1);
};
const ROOK_TRIP = { g1: ['h1', 'f1'], c1: ['a1', 'd1'], g8: ['h8', 'f8'], c8: ['a8', 'd8'] };

export function createScene(el, { themeId, still, onTap, onDrag, onDrop, onHover, onSound }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // yalnız taş kımıldayınca
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  el.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d0806);
  scene.fog = new THREE.Fog(0x0d0806, 17, 34);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = new RoomEnvironment();
  const env = pmrem.fromScene(studio, 0.03).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.38;
  studio.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 80);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enablePan: false, enableDamping: true, dampingFactor: 0.09, minPolarAngle: 0.02, maxPolarAngle: 1.36, rotateSpeed: 0.65, zoomSpeed: 0.7 });
  controls.target.set(0, 0.1, 0);

  // Masanın üstündeki lamba: gölgeyi veren tek ışık; karşıdan gelen soğuk ışık taşların kenarını çizer
  const lamp = new THREE.SpotLight(0xffe0b0, 520, 40, 0.5, 0.75, 1.9);
  lamp.position.set(-5.5, 11, 3.2);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(small ? 1536 : 2048);
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.02;
  lamp.shadow.radius = 5;
  lamp.shadow.camera.near = 5;
  lamp.shadow.camera.far = 22;
  scene.add(lamp, lamp.target);
  const rim = new THREE.DirectionalLight(0xc9d4f2, 0.55);
  rim.position.set(7, 5, -8);
  scene.add(rim);
  // Terfi parıltısı hep sahnededir: ışık sayısı değişirse bütün malzemeler yeniden derlenir ve oyun takılır
  const glow = new THREE.PointLight(0xffc860, 0, 5, 1.6);
  scene.add(glow);

  const geometries = createPieceGeometries();
  const shared = [...Object.values(geometries), env];
  const keep = (x) => {
    shared.push(x);
    return x;
  };

  const boardMat = new THREE.MeshPhysicalMaterial({ clearcoat: 0.45, clearcoatRoughness: 0.25 });
  const sideMat = new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.5 });
  const tableMat = new THREE.MeshStandardMaterial({ roughness: 0.78, envMapIntensity: 0.35 });
  const pieceMats = { w: new THREE.MeshPhysicalMaterial({ clearcoatRoughness: 0.22 }), b: new THREE.MeshPhysicalMaterial({ clearcoatRoughness: 0.18 }) };
  [boardMat, sideMat, tableMat, pieceMats.w, pieceMats.b].forEach(keep);

  // Tahta: üstü tek dokulu, kenarı pahlı gövde
  const top = new THREE.Mesh(keep(new THREE.PlaneGeometry(FRAME, FRAME)), boardMat);
  top.rotation.x = -Math.PI / 2;
  top.receiveShadow = true;
  const slab = new THREE.Shape();
  const half = FRAME / 2;
  const r = 0.12;
  slab.moveTo(-half + r, -half);
  slab.lineTo(half - r, -half);
  slab.quadraticCurveTo(half, -half, half, -half + r);
  slab.lineTo(half, half - r);
  slab.quadraticCurveTo(half, half, half - r, half);
  slab.lineTo(-half + r, half);
  slab.quadraticCurveTo(-half, half, -half, half - r);
  slab.lineTo(-half, -half + r);
  slab.quadraticCurveTo(-half, -half, -half + r, -half);
  const body = new THREE.Mesh(keep(new THREE.ExtrudeGeometry(slab, { depth: 0.34, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 4 })), sideMat);
  body.rotation.x = -Math.PI / 2;
  body.position.y = -0.34 - 0.072;
  body.castShadow = true;
  body.receiveShadow = true;
  const table = new THREE.Mesh(keep(new THREE.PlaneGeometry(70, 70)), tableMat);
  table.rotation.x = -Math.PI / 2;
  table.position.y = -0.48;
  table.receiveShadow = true;
  scene.add(top, body, table);

  // Kare işaretleri
  const flat = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const overlay = (map, color, opacity) => keep(new THREE.MeshBasicMaterial({ map, color, opacity, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const dotMap = keep(discTexture([[0, '#fff'], [0.3, '#fff'], [0.36, 'rgba(255,255,255,0.25)'], [0.6, 'rgba(255,255,255,0)']]));
  const ringMap = keep(discTexture([[0, 'rgba(255,255,255,0)'], [0.72, 'rgba(255,255,255,0)'], [0.78, '#fff'], [0.92, '#fff'], [0.98, 'rgba(255,255,255,0)']]));
  const glowMap = keep(discTexture([[0, '#fff'], [0.5, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]));
  const MARKS = {
    last: overlay(null, 0xf2b84b, 0.3),
    from: overlay(null, 0xf2b84b, 0.5),
    dot: overlay(dotMap, 0xffd27a, 0.95),
    take: overlay(ringMap, 0xffb13d, 1),
    risk: overlay(ringMap, 0xff5a3c, 0.95),
    check: overlay(glowMap, 0xff2a12, 0.95),
    hint: overlay(null, 0x62c7a4, 0.55),
    hover: overlay(ringMap, 0xffffff, 0.55),
  };
  const marks = new THREE.Group();
  const hoverMark = new THREE.Mesh(flat, MARKS.hover);
  hoverMark.visible = false;
  hoverMark.position.y = 0.012;
  scene.add(marks, hoverMark);

  const shade = keep(new THREE.MeshBasicMaterial({ map: keep(discTexture([[0, 'rgba(0,0,0,0.75)'], [0.55, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']])), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  const proxyGeo = keep(new THREE.CylinderGeometry(0.28, 0.36, 1, 10).translate(0, 0.5, 0));
  const proxyMat = keep(new THREE.MeshBasicMaterial({ visible: false }));

  // — Hareketler —
  const tweens = new Set();
  let dirty = 2;
  let frame = 0;
  let disposed = false;
  // Karede tek çizim: sırada bekleyen varsa yenisi eklenmez (yoksa döngü her karede katlanarak çoğalır)
  const schedule = () => {
    if (!frame && !disposed) frame = requestAnimationFrame(loop);
  };
  const invalidate = () => {
    dirty = 2;
    renderer.shadowMap.needsUpdate = true;
    schedule();
  };
  /** Yalnız kamera kımıldadı: gölgeler aynı kalır, yeniden hesaplanmaz */
  const redraw = () => {
    dirty = 2;
    schedule();
  };
  /** step(0..1) her karede çağrılır; söz, hareket bitince tutulur. */
  const tween = (ms, step, { delay = 0, camera: cameraOnly = false } = {}) =>
    new Promise((resolve) => {
      if (still || disposed) {
        step(1);
        invalidate();
        resolve();
        return;
      }
      tweens.add({ start: performance.now() + delay, ms, step, resolve, cameraOnly });
      invalidate();
    });
  let attract = false;
  let last = 0;
  // Cihaz yetişemiyorsa çözünürlük kademe kademe iner: akıcılık keskinlikten önemli
  let slow = 0;
  let drawn = 0;
  function adapt(now) {
    const gap = now - drawn;
    drawn = now;
    if (gap > 200) return; // ara verilmişti
    slow = Math.max(0, slow + (gap > 24 ? 1 : -0.5));
    const ratio = renderer.getPixelRatio();
    if (slow < 14 || ratio <= 1) return;
    slow = 0;
    renderer.setPixelRatio(Math.max(1, ratio - 0.3));
    dirty = 2;
  }
  function loop(now) {
    frame = 0;
    if (disposed) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    for (const t of [...tweens]) {
      if (now < t.start) continue;
      if (!t.cameraOnly) renderer.shadowMap.needsUpdate = true;
      const k = clamp((now - t.start) / t.ms, 0, 1);
      t.step(k);
      if (k === 1) {
        tweens.delete(t);
        t.resolve();
      }
    }
    if (attract && !still) {
      const spin = camera.position.clone().sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.09);
      camera.position.copy(controls.target).add(spin);
    }
    const moved = !flying && controls.update();
    if (flying || attract) camera.lookAt(controls.target);
    if (moved || tweens.size || attract) dirty = 2;
    if (dirty > 0) {
      dirty -= 1;
      renderer.render(scene, camera);
      adapt(now);
    }
    if (dirty > 0 || tweens.size || attract) schedule();
    else slow = 0;
  }
  let flying = false;
  controls.addEventListener('change', redraw);

  // — Kamera —
  let side = 'w';
  let inset = { top: 0, right: 0, bottom: 0, left: 0 };
  /** Tahta, üstteki ve alttaki şeritlerin arasına sığacak kadar yaklaşılır. */
  function pose(polar, azimuth, margin = 1) {
    const dir = new THREE.Vector3().setFromSphericalCoords(1, polar, azimuth);
    const probe = camera.clone();
    // Dar ekranda çerçevenin dışı taşabilir: karelerin büyük olması daha önemli
    const e = camera.aspect < 0.8 ? 4.3 : FRAME / 2 - 0.15;
    const corners = [-e, e].flatMap((x) => [-e, e].flatMap((z) => [new THREE.Vector3(x, 0, z), new THREE.Vector3(x * 0.86, polar > 0.2 ? 1.25 : 0.2, z * 0.86)]));
    const fits = (d, y) => {
      probe.position.copy(dir).multiplyScalar(d).add(new THREE.Vector3(0, 0, 0));
      probe.lookAt(0, 0, 0);
      probe.updateMatrixWorld();
      let [lo, hi, wide] = [Infinity, -Infinity, 0];
      for (const c of corners) {
        const v = c.clone().project(probe);
        lo = Math.min(lo, v.y);
        hi = Math.max(hi, v.y);
        wide = Math.max(wide, Math.abs(v.x));
      }
      if (y) return [lo, hi];
      return wide < 0.985 && hi - lo < 1.95;
    };
    let [a, b] = [5, 60];
    for (let i = 0; i < 26; i += 1) {
      const m = (a + b) / 2;
      if (fits(m)) b = m;
      else a = m;
    }
    return { dir, distance: b * margin, span: fits(b, true) };
  }
  function applyOffset(span) {
    const w = el.clientWidth;
    const h = el.clientHeight;
    const rw = Math.max(120, w - inset.left - inset.right);
    const rh = Math.max(120, h - inset.top - inset.bottom);
    // Görünen dikdörtgen tam kare sayılır, tuval onun dışına taşar; tahta dikeyde ortalanır
    const shift = ((span[0] + span[1]) / 4) * rh;
    camera.aspect = rw / rh;
    camera.setViewOffset(rw, rh, -inset.left, -inset.top - shift, w, h);
    camera.updateProjectionMatrix();
  }
  const angles = () => {
    const rw = el.clientWidth - inset.left - inset.right;
    const rh = el.clientHeight - inset.top - inset.bottom;
    const tall = rw / Math.max(1, rh);
    const polar = tall < 0.8 ? 0.55 : tall < 1.2 ? 0.78 : 0.92;
    return [polar, side === 'w' ? 0 : Math.PI];
  };
  let flight = 0;
  /** Kamerayı yerine uçurur. from verilirse oradan başlar: { polar, azimuth, far } */
  function fly(ms = 900, from = null, to = null) {
    flight += 1;
    const mine = flight;
    const [polar, azimuth] = to ? [to.polar, to.azimuth] : angles();
    camera.clearViewOffset();
    camera.aspect = Math.max(120, el.clientWidth - inset.left - inset.right) / Math.max(120, el.clientHeight - inset.top - inset.bottom);
    camera.updateProjectionMatrix();
    const goal = pose(polar, azimuth);
    applyOffset(goal.span);
    controls.minDistance = goal.distance * 0.45;
    controls.maxDistance = goal.distance * 1.35;
    scene.fog.near = goal.distance + 7;
    scene.fog.far = goal.distance + 24;
    const now = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const start = from ?? { polar: now.phi, azimuth: now.theta, distance: now.radius };
    let turn = azimuth - start.azimuth;
    if (!from) turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const d0 = start.distance ?? goal.distance * (start.far ?? 1);
    const t0 = controls.target.clone();
    const t1 = new THREE.Vector3(0, 0, 0);
    flying = true;
    return tween(ms, (k) => {
      if (mine !== flight) return;
      const t = ease(k);
      controls.target.lerpVectors(t0, t1, t);
      camera.position.setFromSphericalCoords(mix(d0, goal.distance, t), mix(start.polar, polar, t), start.azimuth + turn * t).add(controls.target);
      camera.lookAt(controls.target);
      if (k === 1) {
        flying = false;
        controls.update();
      }
    }, { camera: true });
  }

  // — Taşlar —
  const pieces = new Map(); // kare → taş
  const trays = { w: [], b: [] }; // alınan taşlar, taşın kendi rengine göre
  const yawOf = (type, color) => (type === 'n' ? (color === 'w' ? 0.6 : Math.PI + 0.6) : 0);

  function spawn(type, color) {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(geometries[type], pieceMats[color]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.rotation.y = yawOf(type, color);
    const blob = new THREE.Mesh(flat, shade);
    blob.scale.setScalar(type === 'p' ? 0.78 : 0.94);
    blob.position.y = 0.004;
    const proxy = new THREE.Mesh(proxyGeo, proxyMat);
    proxy.scale.y = HEIGHTS[type];
    group.add(mesh, blob, proxy);
    scene.add(group);
    const piece = { type, color, group, mesh, blob, square: null };
    proxy.userData.piece = piece;
    return piece;
  }
  const retype = (piece, type) => {
    piece.type = type;
    piece.mesh.geometry = geometries[type];
    piece.mesh.rotation.y = yawOf(type, piece.color);
    piece.group.children[2].scale.y = HEIGHTS[type];
  };
  /** Gölge lekesi yerde kalır, taş yükseldikçe silinir. */
  const lift = (piece, y) => {
    piece.mesh.position.y = y;
    piece.blob.visible = y < 0.25;
  };
  const drop = (piece) => scene.remove(piece.group);

  /** Alınan taşların yan tarafta dizildiği yer */
  const traySpot = (color, n) => {
    const col = Math.floor(n / 8);
    const s = color === 'w' ? -1 : 1; // siyahın aldıkları (beyaz taşlar) siyahın solunda değil, beyaza göre solda durur
    return [s * (half + 0.55 + col * 0.72), -0.48, s * (3.4 - (n % 8) * 0.78)];
  };
  function toTray(piece, animate, push = null) {
    const n = trays[piece.color].length;
    trays[piece.color].push(piece);
    const [x, y, z] = traySpot(piece.color, n);
    const { group, mesh } = piece;
    piece.square = null;
    if (!animate) {
      group.position.set(x, y, z);
      mesh.rotation.z = 0;
      mesh.rotation.x = 0;
      group.scale.setScalar(0.82);
      return Promise.resolve();
    }
    const from = group.position.clone();
    const dir = push ?? new THREE.Vector3(x - from.x, 0, z - from.z).normalize();
    const axis = new THREE.Vector3(dir.z, 0, -dir.x);
    // Darbe: taş vuruş yönünde devrilir, savrulup yandaki yerine iner
    return tween(820, (k) => {
      const hit = clamp(k / 0.28, 0, 1);
      const go = ease(clamp((k - 0.16) / 0.84, 0, 1));
      group.position.set(mix(from.x + dir.x * 0.3 * easeOut(hit), x, go), mix(0, y, go) + Math.sin(go * Math.PI) * 2.3, mix(from.z + dir.z * 0.3 * easeOut(hit), z, go));
      group.scale.setScalar(mix(1, 0.82, go));
      group.quaternion.setFromAxisAngle(axis, mix(easeOut(hit) * 1.1, Math.PI * 2, go));
      piece.blob.visible = k === 1;
      if (k === 1) {
        group.quaternion.identity();
        onSound('tray');
      }
    });
  }

  function travel(piece, to, { ms = 480, hop = 0.22, sound = 'land', delay = 0 } = {}) {
    const [x, z] = squareXZ(to);
    const { group } = piece;
    let from = null;
    let y0 = 0;
    return tween(
      ms,
      (k) => {
        from ??= group.position.clone();
        if (k < 0.05) y0 = piece.mesh.position.y;
        const t = ease(k);
        group.position.set(mix(from.x, x, t), mix(from.y, 0, t), mix(from.z, z, t));
        group.scale.setScalar(mix(group.scale.x, 1, t));
        lift(piece, Math.max(y0 * (1 - t), Math.sin(Math.PI * clamp(k * 1.04, 0, 1)) * hop));
        // Giderken hafifçe öne eğilir, konarken dikleşir
        const lean = Math.sin(Math.PI * k) * 0.13 * Math.min(1, hop * 2.2);
        piece.mesh.rotation.x = piece.type === 'n' ? 0 : Math.sign(z - from.z) * lean;
        if (k === 1) {
          lift(piece, 0);
          piece.mesh.rotation.x = 0;
          onSound(sound);
        }
      },
      { delay }
    );
  }

  /** Taş yukarıdan düşer, hafifçe seker, oturur. */
  function fall(piece, height, delay) {
    piece.group.position.y = still ? 0 : height;
    piece.blob.visible = false;
    return tween(
      620,
      (k) => {
        const air = k < 0.72 ? 1 - (k / 0.72) ** 2 : 0;
        const bounce = k >= 0.72 ? Math.sin(((k - 0.72) / 0.28) * Math.PI) * 0.09 : 0;
        piece.group.position.y = k === 1 ? 0 : air * height + bounce;
        if (k > 0.72) piece.blob.visible = true;
      },
      { delay }
    );
  }
  /** Taş masadan yukarı çekilip kaldırılır. */
  function rise(piece, delay) {
    piece.blob.visible = false;
    return tween(
      420,
      (k) => {
        piece.group.position.y = k * k * 9;
        if (k === 1) drop(piece);
      },
      { delay }
    );
  }

  /**
   * Verilen dizilişi kurar. Aynı karede aynı taş duruyorsa dokunmaz, yer değiştireni kaydırır.
   * morph: menüde mod değişti; fazla taşlar yukarı çekilir, eksikler yukarıdan iner.
   */
  function setPosition(board, captured, animate, morph = false) {
    const want = new Map(board.map((p) => [p.square, p]));
    const free = [];
    for (const [square, piece] of [...pieces]) {
      const w = want.get(square);
      if (w && w.type === piece.type && w.color === piece.color) {
        settle(piece);
        want.delete(square);
      } else {
        pieces.delete(square);
        free.push(piece);
      }
    }
    free.push(...trays.w, ...trays.b);
    trays.w = [];
    trays.b = [];
    const jobs = [];
    for (const [square, w] of want) {
      let i = free.findIndex((p) => p.color === w.color && p.type === w.type);
      if (i < 0 && !morph) i = free.findIndex((p) => p.color === w.color && p.type === 'p' && w.type !== 'p');
      const old = i >= 0 ? free.splice(i, 1)[0] : null;
      const piece = old ?? spawn(w.type, w.color);
      if (piece.type !== w.type) retype(piece, w.type);
      piece.square = square;
      pieces.set(square, piece);
      piece.group.quaternion.identity();
      if (old && animate) jobs.push(travel(piece, square, { ms: 520, hop: 0.9, sound: morph ? 'soft' : 'land' }));
      else {
        settle(piece);
        if (morph) jobs.push(fall(piece, 9, 120 + Math.random() * 260));
      }
    }
    for (const color of ['w', 'b'])
      for (const type of captured[color]) {
        const i = free.findIndex((p) => p.color === color && p.type === type);
        const piece = i >= 0 ? free.splice(i, 1)[0] : spawn(type, color);
        piece.group.quaternion.identity();
        lift(piece, 0);
        toTray(piece, false);
      }
    if (morph) for (const piece of free) jobs.push(rise(piece, Math.random() * 120));
    else free.forEach(drop);
    invalidate();
    return Promise.all(jobs);
  }
  function settle(piece) {
    const [x, z] = squareXZ(piece.square);
    piece.group.position.set(x, 0, z);
    piece.group.scale.setScalar(1);
    piece.mesh.rotation.set(0, yawOf(piece.type, piece.color), 0);
    lift(piece, 0);
  }

  /** Oynanan hamleyi canlandırır. move: chess.js'in ayrıntılı hamlesi. */
  async function playMove(move) {
    const piece = pieces.get(move.from);
    if (!piece) return;
    const dragged = piece === held;
    held = null;
    const victimSquare = move.flags.includes('e') ? move.to[0] + move.from[1] : move.to;
    const victim = move.captured ? pieces.get(victimSquare) : null;
    pieces.delete(move.from);
    if (victim) pieces.delete(victimSquare);
    pieces.set(move.to, piece);
    piece.square = move.to;
    const [x0, z0] = squareXZ(move.from);
    const [x1, z1] = squareXZ(move.to);
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const knight = piece.type === 'n';
    const ms = dragged ? 160 : 360 + dist * 45 + (knight ? 120 : 0);
    const jobs = [travel(piece, move.to, { ms, hop: dragged ? 0 : knight ? 1.25 : victim ? 0.65 : 0.2, sound: victim ? 'take' : 'land' })];
    if (victim) {
      const push = new THREE.Vector3(x1 - x0, 0, z1 - z0).normalize();
      jobs.push(tween(Math.max(1, ms * 0.72), () => {}).then(() => !disposed && toTray(victim, true, push)));
    }
    const trip = move.flags.match(/[kq]/) && ROOK_TRIP[move.to];
    if (trip) {
      const rook = pieces.get(trip[0]);
      pieces.delete(trip[0]);
      pieces.set(trip[1], rook);
      rook.square = trip[1];
      jobs.push(travel(rook, trip[1], { ms: 460, hop: 0.9, delay: 170 }));
    }
    await Promise.all(jobs);
    if (move.promotion && !disposed) await promote(piece, move.promotion);
  }
  /** Terfi: piyon dönerek yükselir, yeni taş olarak iner. */
  async function promote(piece, type) {
    glow.position.set(piece.group.position.x, 1.1, piece.group.position.z);
    let swapped = false;
    await tween(900, (k) => {
      lift(piece, Math.sin(k * Math.PI) * 0.9);
      piece.mesh.scale.setScalar(k < 0.5 ? 1 - k * 0.7 : 0.65 + (k - 0.5) * 0.7);
      if (k >= 0.5 && !swapped) {
        swapped = true;
        retype(piece, type);
      }
      piece.mesh.rotation.y = yawOf(piece.type, piece.color) + (1 - easeOut(k)) * Math.PI * 4;
      glow.intensity = Math.sin(k * Math.PI) * 26;
    });
    piece.mesh.scale.setScalar(1);
    piece.mesh.rotation.y = yawOf(piece.type, piece.color);
    glow.intensity = 0;
    onSound('land');
    invalidate();
  }

  /** Açılış: taşlar gökten sırayla yerine iner, kamera masaya alçalır. */
  function enter() {
    const list = [...pieces.values()];
    fly(still ? 1 : 2300, { polar: 1.28, azimuth: (side === 'w' ? 0 : Math.PI) + 2.1, far: 0.72 });
    return Promise.all(
      list.map((piece) => {
        const [x, z] = squareXZ(piece.square);
        const delay = 250 + (Math.abs(x) + Math.abs(z)) * 85 + (piece.type === 'p' ? 0 : 260);
        return fall(piece, 9, delay).then(() => piece.type !== 'p' && onSound('soft'));
      })
    );
  }

  /** Oyun sonu. Mat olan ya da terk eden şah devrilir, ışık daralır, kamera yanına iner. */
  async function finale(loser) {
    const king = [...pieces.values()].find((p) => p.type === 'k' && p.color === loser);
    if (!king) return;
    const { x, z } = king.group.position;
    flight += 1;
    flying = true;
    const from = camera.position.clone();
    const t0 = controls.target.clone();
    const t1 = new THREE.Vector3(x * 0.75, 0.25, z * 0.75);
    const offset = from.clone().sub(t0);
    const near = new THREE.Spherical().setFromVector3(offset);
    const goal = new THREE.Spherical(near.radius * 0.62, Math.max(near.phi, 0.95), near.theta + 0.55);
    const mine = flight;
    const exposure = renderer.toneMappingExposure;
    const light = [lamp.angle, lamp.intensity];
    const aim = lamp.target.position.clone();
    void tween(1900, (k) => {
      if (mine !== flight) return;
      const t = ease(k);
      controls.target.lerpVectors(t0, t1, t);
      camera.position.setFromSphericalCoords(mix(near.radius, goal.radius, t), mix(near.phi, goal.phi, t), mix(near.theta, goal.theta, t)).add(controls.target);
      camera.lookAt(controls.target);
      if (k === 1) {
        flying = false;
        controls.minDistance = Math.min(controls.minDistance, goal.radius * 0.9);
      }
    });
    void tween(1500, (k) => {
      lamp.angle = mix(light[0], 0.27, ease(k));
      lamp.target.position.set(mix(aim.x, x, ease(k)), 0, mix(aim.z, z, ease(k)));
      scene.environmentIntensity = mix(0.38, 0.17, k) * (THEMES[current].white.metalness ? 1.6 : 1);
      renderer.toneMappingExposure = exposure;
    });
    // Önce sallanır, sonra devrilir ve hafifçe yuvarlanır
    // Boş tarafa düşer: çevresi en açık, izleyene en yakın yön
    const toEye = Math.atan2(camera.position.x - x, camera.position.z - z);
    const crowd = (a) => {
      const [px, pz] = [x + Math.sin(a) * 0.95, z + Math.cos(a) * 0.95];
      return [...pieces.values()].reduce((sum, p) => (p === king ? sum : sum + Math.max(0, 1.05 - Math.hypot(p.group.position.x - px, p.group.position.z - pz))), 0) * 4 + (1 - Math.cos(a - toEye - 0.9)) * 0.5;
    };
    const yaw = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2).sort((a, c) => crowd(a) - crowd(c))[0];
    const axis = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const lay = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    let knocked = false;
    await tween(
      1500,
      (k) => {
        const sway = k < 0.3 ? Math.sin((k / 0.3) * Math.PI * 2) * 0.09 : 0;
        const fall = k < 0.3 ? 0 : Math.min(1, ((k - 0.3) / 0.36) ** 2.2);
        const settleBack = k > 0.66 ? Math.abs(Math.sin(((k - 0.66) / 0.34) * Math.PI * 2)) * (1 - k) * 0.22 : 0;
        const a = sway + fall * 1.5 - settleBack;
        king.group.quaternion.setFromAxisAngle(axis, a);
        // Kaidenin kenarı üstünde döner: ekseni kenara taşı
        const edge = 0.36;
        king.group.position.set(x + lay.x * edge * (1 - Math.cos(a)), Math.max(0, Math.sin(a)) * edge * (1 - 0.1 * fall), z + lay.z * edge * (1 - Math.cos(a)));
        king.blob.visible = a < 0.3;
        if (fall === 1 && !knocked) {
          knocked = true;
          onSound('fall');
        }
      },
      { delay: 500 }
    );
  }
  function resetLight() {
    lamp.angle = 0.5;
    lamp.target.position.set(0, 0, 0);
    scene.environmentIntensity = THEMES[current].white.metalness ? 0.75 : 0.38;
    for (const piece of pieces.values()) piece.group.quaternion.identity();
  }

  // — Görünüm —
  let current = null;
  let themed = [];
  function setTheme(id) {
    if (current === id) return;
    current = id;
    const theme = THEMES[id];
    themed.forEach((x) => x.dispose());
    themed = [];
    const own = (x) => {
      themed.push(x);
      return x;
    };
    boardMat.map = own(boardTexture(theme, FRAME, small ? 1536 : 2048));
    boardMat.roughness = theme.gloss + 0.16;
    boardMat.clearcoatRoughness = theme.gloss * 0.8;
    sideMat.map = own(plainTexture(theme.frame, 5, 0.12));
    tableMat.map = own(plainTexture(theme.table, 9, 5));
    for (const color of ['w', 'b']) {
      const t = color === 'w' ? theme.white : theme.black;
      const m = pieceMats[color];
      m.map = t.kind ? own(pieceTexture(t, color === 'w' ? 21 : 43)) : null;
      m.color.set(t.color ?? '#ffffff');
      m.metalness = t.metalness ?? 0;
      m.roughness = t.roughness;
      m.clearcoat = t.clearcoat;
      m.needsUpdate = true;
    }
    [boardMat, sideMat, tableMat].forEach((m) => {
      m.needsUpdate = true;
    });
    scene.environmentIntensity = theme.white.metalness ? 0.75 : 0.38;
    invalidate();
  }

  /** list: [{ square, kind }] */
  function setMarks(list) {
    marks.clear();
    for (const { square, kind } of list) {
      const mark = new THREE.Mesh(flat, MARKS[kind]);
      const [x, z] = squareXZ(square);
      mark.position.set(x, kind === 'last' ? 0.006 : 0.009, z);
      if (kind === 'check') mark.scale.setScalar(1.25);
      mark.renderOrder = kind === 'last' ? 1 : 2;
      marks.add(mark);
    }
    invalidate();
  }

  let raised = null;
  /** Seçilen taş hafifçe havalanır. */
  function setSelected(square) {
    const next = square ? pieces.get(square) : null;
    if (next === raised) return;
    const before = raised;
    raised = next;
    if (before && before !== held && before.square && pieces.get(before.square) === before && !tweens.size) void tween(140, (k) => lift(before, 0.2 * (1 - k)));
    if (next && next !== held) void tween(160, (k) => raised === next && next !== held && next.square === square && lift(next, 0.2 * easeOut(k)));
  }

  // — Dokunma —
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const aimRay = (event) => {
    const box = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), camera);
  };
  const planeHit = (height = 0) => {
    ground.constant = -height;
    return ray.ray.intersectPlane(ground, new THREE.Vector3());
  };
  /** Dokunulan taşın karesi ve dokunulan zemin karesi; hangisinin kastedildiğine React karar verir. */
  const pick = (event) => {
    aimRay(event);
    const proxies = [...pieces.values()].map((p) => p.group.children[2]);
    const piece = ray.intersectObjects(proxies, false)[0]?.object.userData.piece;
    const p = planeHit();
    return { piece: piece?.square ?? null, ground: p ? squareAt(p.x, p.z) : null };
  };
  let held = null; // parmakla taşınan taş
  let press = null;
  let hovered = null;
  const down = (event) => {
    if (!event.isPrimary || event.button) return;
    const hit = pick(event);
    press = { x: event.clientX, y: event.clientY, hit, moved: false, drag: false };
    // Oynanabilir bir taşın üstünden başlayan sürükleme kamerayı değil taşı götürür
    if (hit.piece && onDrag(hit.piece, true)) {
      press.drag = true;
      controls.enabled = false;
    }
  };
  const moveHand = (event) => {
    if (!event.isPrimary) return;
    if (!press) {
      if (event.pointerType !== 'mouse') return;
      const hit = pick(event);
      const square = onHover(hit);
      if (square === hovered) return;
      hovered = square;
      hoverMark.visible = Boolean(square);
      if (square) {
        const [x, z] = squareXZ(square);
        hoverMark.position.set(x, 0.012, z);
      }
      renderer.domElement.style.cursor = square ? 'pointer' : 'grab';
      redraw();
      return;
    }
    if (!press.moved && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 7) {
      press.moved = true;
      if (press.drag) {
        held = pieces.get(press.hit.piece) ?? null;
        onDrag(press.hit.piece, false);
      }
    }
    if (press.moved && held) {
      aimRay(event);
      const p = planeHit(0.35);
      if (p) {
        held.group.position.set(clamp(p.x, -4.6, 4.6), 0, clamp(p.z, -4.6, 4.6));
        lift(held, 0.4);
        const square = squareAt(p.x, p.z);
        hoverMark.visible = Boolean(square);
        if (square) {
          const [x, z] = squareXZ(square);
          hoverMark.position.set(x, 0.012, z);
        }
        press.over = square;
      }
      invalidate();
    }
  };
  const up = (event) => {
    if (!event.isPrimary || !press) return;
    const { moved, hit, over } = press;
    press = null;
    controls.enabled = !attract;
    hovered = null;
    hoverMark.visible = false;
    if (held) {
      const piece = held;
      const ok = event.type === 'pointerup' && over && onDrop(piece.square, over);
      if (!ok) {
        held = null;
        void travel(piece, piece.square, { ms: 220, hop: 0.05, sound: 'soft' });
      }
    } else if (!moved && event.type === 'pointerup') onTap(hit);
    invalidate();
  };
  const leave = () => {
    hovered = null;
    hoverMark.visible = false;
    redraw();
  };
  const dom = renderer.domElement;
  // OrbitControls'tan önce çalışsın diye yakalama aşamasında dinlenir
  dom.addEventListener('pointerdown', down, true);
  dom.addEventListener('pointerleave', leave);
  window.addEventListener('pointermove', moveHand);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  const resize = () => {
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    void fly(1);
  };
  const observer = new ResizeObserver(resize);

  setTheme(themeId);
  renderer.setSize(el.clientWidth || 1, el.clientHeight || 1, false);
  camera.position.set(0, 9, 12);
  observer.observe(el);

  return {
    setTheme,
    setPosition,
    setMarks,
    setSelected,
    playMove,
    enter,
    finale,
    resetLight,
    setView(next) {
      side = next.side;
      const old = inset;
      inset = next.inset;
      return fly(Object.keys(old).some((k) => old[k] !== inset[k]) ? 700 : 900);
    },
    setAttract(on) {
      attract = on;
      controls.enabled = !on;
      invalidate();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove', moveHand);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      for (const t of tweens) t.resolve();
      tweens.clear();
      controls.dispose();
      [...shared, ...themed].forEach((x) => x.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      dom.remove();
    },
  };
}
