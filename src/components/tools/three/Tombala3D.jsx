import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';

/**
 * Tombala küresi: toplar camın içinde durur, çekilişte karışır, çıkan top yuvarlanarak öne gelir.
 *
 * Sayıyı bu sahne seçmez; oyun seçer (lib/tombalaGame). Sahne yalnızca gösterir:
 *  - mixing true olunca toplar karışır,
 *  - number değişince o sayıyı taşıyan top küreden çıkıp sağda durur,
 *  - remaining küredeki top sayısını belirler (en çok MAX_BALLS top çizilir).
 * onShown(sayı): top yerine oturunca çağrılır (sesli anons o an okunur).
 * onFail: WebGL açılamazsa çağrılır, üst bileşen düz topa döner.
 */
const MAX_BALLS = 34;
const R = 1.5; // kürenin yarıçapı
const BALL = 0.2;
const DRUM_X = -1.85;
const SHOW = { x: 2.05, y: -0.05, z: 0.4, r: 1.22 };
const MIN_MIX_MS = 1000;
const ROLL_MS = 950;
const CAMERA_Z = 7.7;
// Top sağda durduğu için kamera ona yandan bakar; sayı tam karşıya gelsin diye bu kadar çevrilir
const FACE = -Math.atan2(SHOW.x, CAMERA_Z - SHOW.z);
const IVORY = '#f4ecd8';
const RED = '#c5301f';
const INK = '#2a2118';

function numberTexture(number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = IVORY;
  ctx.fillRect(0, 0, 1024, 512);
  const text = String(number);
  // Ön yüz (kameraya bakan) ve arka yüz: top yuvarlanırken sayı iki kez görünür
  for (const x of [256, 768]) {
    ctx.lineWidth = 22;
    ctx.strokeStyle = RED;
    ctx.beginPath();
    ctx.ellipse(x, 256, 150, 138, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = `800 ${text.length > 1 ? 150 : 170}px Manrope, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, 262);
    // 6 ile 9, 66 ile 99 karışmasın
    if (/^[69]+$/.test(text)) ctx.fillRect(x - 44, 338, 88, 12);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function plainTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = IVORY;
  ctx.fillRect(0, 0, 128, 64);
  // Çıkan topun küçüğü: kırmızı halka
  ctx.strokeStyle = RED;
  ctx.lineWidth = 5;
  for (const x of [32, 96]) {
    ctx.beginPath();
    ctx.arc(x, 32, 15, 0, Math.PI * 2);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const easeOut = (t) => 1 - (1 - t) ** 3;

export default function Tombala3D({ number, mixing, remaining, onShown, onFail }) {
  const host = useRef(null);
  const api = useRef(null);
  const fail = useRef(onFail);
  const shownCb = useRef(onShown);
  const first = useRef({ number, remaining });

  useEffect(() => {
    fail.current = onFail;
    shownCb.current = onShown;
  });

  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      fail.current?.();
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 2, 0.1, 50);
    camera.position.set(0, -0.12, CAMERA_Z);
    scene.add(new THREE.HemisphereLight(0xfff6e6, 0x3a2a1a, 1.5));
    const key = new THREE.DirectionalLight(0xfff1d6, 2.2);
    key.position.set(-3, 5, 6);
    scene.add(key);

    const disposables = [];
    const keep = (item) => {
      disposables.push(item);
      return item;
    };

    // Küre: arkada koyu iç yüz, önde ince cam, çevresinde pirinç çember
    const drum = new THREE.Group();
    drum.position.x = DRUM_X;
    scene.add(drum);
    const shell = keep(new THREE.SphereGeometry(R + 0.04, 48, 32));
    drum.add(new THREE.Mesh(shell, keep(new THREE.MeshBasicMaterial({ color: 0x0a0806, side: THREE.BackSide, transparent: true, opacity: 0.55 }))));
    const glass = new THREE.Mesh(shell, keep(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.11, roughness: 0.05, metalness: 0.1, depthWrite: false })));
    glass.renderOrder = 3;
    drum.add(glass);
    const brass = keep(new THREE.MeshStandardMaterial({ color: 0xc79a55, roughness: 0.35, metalness: 0.85 }));
    const rim = new THREE.Mesh(keep(new THREE.TorusGeometry(R + 0.05, 0.05, 12, 72)), brass);
    drum.add(rim);
    const band = new THREE.Mesh(keep(new THREE.TorusGeometry(R + 0.05, 0.035, 10, 72)), brass);
    band.rotation.x = Math.PI / 2;
    band.renderOrder = 4;
    drum.add(band);
    const foot = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.5, 0.75, 0.22, 32)), brass);
    foot.position.y = -R - 0.14;
    drum.add(foot);

    const ballGeo = keep(new THREE.SphereGeometry(1, 28, 20));
    const plainMat = keep(new THREE.MeshStandardMaterial({ map: keep(plainTexture()), roughness: 0.35 }));

    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -15, 0) });
    const mat = new CANNON.Material('top');
    world.addContactMaterial(new CANNON.ContactMaterial(mat, mat, { friction: 0.05, restitution: 0.55 }));
    const sphere = new CANNON.Sphere(BALL);
    let balls = [];

    const addBall = () => {
      const mesh = new THREE.Mesh(ballGeo, plainMat);
      mesh.scale.setScalar(BALL);
      drum.add(mesh);
      const body = new CANNON.Body({ mass: 1, shape: sphere, material: mat, linearDamping: 0.22, angularDamping: 0.3 });
      // Kürenin alt yarısına rastgele dizilir
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * (R - BALL) * 0.8;
      body.position.set(Math.cos(a) * d * 0.9, -Math.random() * (R - BALL) * 0.75, Math.sin(a) * d * 0.6);
      body.quaternion.setFromEuler(Math.random() * 6, Math.random() * 6, 0);
      world.addBody(body);
      balls.push({ mesh, body });
    };
    const setCount = (count) => {
      const want = Math.max(0, Math.min(MAX_BALLS, count));
      while (balls.length < want) addBall();
      while (balls.length > want) {
        const gone = balls.pop();
        drum.remove(gone.mesh);
        world.removeBody(gone.body);
      }
    };

    // Çıkan top
    const shown = new THREE.Mesh(ballGeo, keep(new THREE.MeshStandardMaterial({ roughness: 0.3 })));
    shown.visible = false;
    scene.add(shown);
    const shadow = new THREE.Mesh(keep(new THREE.CircleGeometry(1, 32)), keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32 })));
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(SHOW.r * 0.9, SHOW.r * 0.9, 1);
    shadow.position.set(SHOW.x, SHOW.y - SHOW.r - 0.02, SHOW.z);
    shadow.visible = false;
    scene.add(shadow);

    const setNumber = (value) => {
      shown.material.map?.dispose();
      shown.material.map = numberTexture(value);
      shown.material.needsUpdate = true;
    };
    const rest = () => {
      shown.position.set(SHOW.x, SHOW.y, SHOW.z);
      shown.scale.setScalar(SHOW.r);
      shown.rotation.set(0, FACE, 0);
      shown.visible = true;
      shadow.visible = true;
      shadow.material.opacity = 0.32;
    };

    let frame = 0;
    let lastTime = 0;
    let mixUntil = 0; // karıştırma en erken bu anda biter
    let mixHeld = false; // üst bileşen "karışıyor" dediği sürece
    let mixStart = 0;
    let pending = null; // karışma bitince çıkacak sayı
    let rollStart = 0; // top yuvarlanarak çıkıyor
    let leaveStart = 0; // eski top sahneden çıkıyor
    let calmSince = 0;
    let rolling = null; // yuvarlanan topun sayısı

    const draw = () => renderer.render(scene, camera);

    const contain = () => {
      const limit = R - BALL;
      for (const { body } of balls) {
        const p = body.position;
        const d = p.length();
        if (d <= limit) continue;
        const nx = p.x / d;
        const ny = p.y / d;
        const nz = p.z / d;
        p.set(nx * limit, ny * limit, nz * limit);
        const out = body.velocity.x * nx + body.velocity.y * ny + body.velocity.z * nz;
        if (out > 0) {
          body.velocity.x -= 1.5 * out * nx;
          body.velocity.y -= 1.5 * out * ny;
          body.velocity.z -= 1.5 * out * nz;
        }
      }
    };

    const stir = (time) => {
      const pulse = 0.75 + 0.25 * Math.sin(time / 90);
      for (const { body } of balls) {
        const p = body.position;
        // Kürenin içinde dönen hava: çevrede teğet, altta yukarı doğru
        body.force.x += -p.y * 24 * pulse + (Math.random() - 0.5) * 36;
        body.force.y += p.x * 24 * pulse + (p.y < -0.3 ? 36 : 10) + (Math.random() - 0.5) * 36;
        body.force.z += (Math.random() - 0.5) * 18 - p.z * 4;
      }
    };

    const tick = (time) => {
      const dt = Math.min(0.05, (time - lastTime) / 1000 || 1 / 60);
      lastTime = time;
      const mixingNow = mixHeld || time < mixUntil;
      if (mixingNow) {
        stir(time);
        band.rotation.z += dt * 5;
        calmSince = time;
      } else if (pending !== null) {
        // Karışma bitti: sıradaki sayı çıkar
        setNumber(pending);
        rolling = pending;
        pending = null;
        rollStart = time;
        leaveStart = 0;
        setCount(wanted);
      }
      world.step(1 / 120, dt, 5);
      contain();
      let busy = mixingNow;
      for (const { mesh, body } of balls) {
        mesh.position.copy(body.position);
        mesh.quaternion.copy(body.quaternion);
        if (body.velocity.lengthSquared() > 0.03) calmSince = time;
      }
      if (time - calmSince < 400) busy = true;

      if (leaveStart) {
        const t = Math.min(1, (time - leaveStart) / 320);
        shown.position.x = SHOW.x + t * t * 3.2;
        shown.rotation.z = -t * 3;
        shadow.material.opacity = 0.32 * (1 - t);
        if (t >= 1) {
          leaveStart = 0;
          shown.visible = false;
          shadow.visible = false;
        } else busy = true;
      }
      if (rollStart) {
        const t = Math.min(1, (time - rollStart) / ROLL_MS);
        const e = easeOut(t);
        const fromX = DRUM_X;
        const fromY = R + 0.1;
        shown.visible = true;
        shadow.visible = true;
        shown.position.x = fromX + (SHOW.x - fromX) * e;
        // Küreden fırlar, bir kez seker, yerine oturur
        const hop = Math.abs(Math.sin(Math.min(1, t * 1.25) * Math.PI * 1.5)) * (1 - e) * 1.3;
        shown.position.y = fromY + (SHOW.y - fromY) * easeOut(Math.min(1, t * 1.6)) + hop;
        shown.position.z = SHOW.z * e;
        shown.scale.setScalar(BALL + (SHOW.r - BALL) * easeOut(Math.min(1, t * 1.3)));
        shown.rotation.z = (1 - e) * -Math.PI * 4;
        shown.rotation.y = FACE + (1 - e) * Math.PI;
        shadow.material.opacity = 0.32 * e;
        if (t >= 1) {
          rollStart = 0;
          rest();
          shownCb.current?.(rolling);
        } else busy = true;
      }

      draw();
      frame = busy ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (frame) return;
      lastTime = calmSince = performance.now();
      frame = requestAnimationFrame(tick);
    };

    let wanted = first.current.remaining;
    const startMix = () => {
      const now = performance.now();
      if (now >= mixUntil && !mixHeld) mixStart = now;
      mixUntil = Math.max(mixUntil, mixStart + MIN_MIX_MS);
      if (shown.visible && !leaveStart && !rollStart) leaveStart = now;
      wake();
    };

    api.current = {
      mix(on) {
        if (on) startMix();
        mixHeld = on;
        wake();
      },
      show(value, count) {
        wanted = count;
        if (value === null) {
          pending = null;
          rollStart = 0;
          shown.visible = false;
          shadow.visible = false;
          setCount(count);
          wake();
          return;
        }
        pending = value;
        // Misafir ekranında "karışıyor" bilgisi gelmez; sayı gelince kısa bir karışma oynar
        if (!mixHeld && performance.now() >= mixUntil) startMix();
        wake();
      },
    };

    const resize = () => {
      const width = el.clientWidth || 1;
      const height = el.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);

    setCount(first.current.remaining);
    if (first.current.number !== null) {
      setNumber(first.current.number);
      rest();
    }
    resize();
    wake();

    return () => {
      api.current = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      shown.material.map?.dispose();
      shown.material.dispose();
      for (const item of disposables) item.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  const lastMix = useRef(false);
  useEffect(() => {
    if (lastMix.current === mixing) return;
    lastMix.current = mixing;
    api.current?.mix(mixing);
  }, [mixing]);

  const lastShown = useRef(`${number}-${remaining}`);
  useEffect(() => {
    const id = `${number}-${remaining}`;
    if (lastShown.current === id) return;
    lastShown.current = id;
    api.current?.show(number, remaining);
  }, [number, remaining]);

  return <div ref={host} className="tk-drum3d" aria-hidden />;
}
