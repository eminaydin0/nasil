import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as CANNON from 'cannon-es';
import { DEPTH, FACES, layoutFor, topFace, uprightFor } from './diceMath';

/**
 * Gerçek fizikli zar masası. Sonucu fizik belirler: zarlar atılır, çarpışır, durunca üstte kalan yüz okunur.
 *
 * throwId her arttığında zarlar atılır; durunca onSettle(değerler) çağrılır.
 * values: masa ilk açıldığında zarların göstereceği yüzler.
 * onImpact: sert çarpmada çağrılır (telefon titreşimi için). onFail: WebGL açılamazsa.
 */
const IVORY = '#f4ecd8';
const PIP = '#2a2118';
const ONE = '#c5301f';
const SPOTS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function faceTexture(value) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = IVORY;
  ctx.fillRect(0, 0, size, size);
  const step = size * 0.25;
  for (const cell of SPOTS[value]) {
    const x = size / 2 + ((cell % 3) - 1) * step;
    const y = size / 2 + (Math.floor(cell / 3) - 1) * step;
    const r = value === 1 ? size * 0.15 : size * 0.085;
    const shade = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
    shade.addColorStop(0, value === 1 ? '#e2503d' : '#4a3c2c');
    shade.addColorStop(1, value === 1 ? ONE : PIP);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export default function Dice3D({ count, values, throwId, onSettle, onImpact, onFail }) {
  const host = useRef(null);
  const api = useRef(null);
  const handlers = useRef({ onSettle, onImpact, onFail });
  const first = useRef(values);

  useEffect(() => {
    handlers.current = { onSettle, onImpact, onFail };
  });

  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      handlers.current.onFail?.();
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0x1a3a2b, 1.25));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
    sun.position.set(-4, 12, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 30 });
    sun.shadow.radius = 4;
    scene.add(sun);

    // Masa çuhası CSS'te; burada yalnızca gölgeyi tutan görünmez zemin var
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.38 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const materials = FACES.map((value) => new THREE.MeshStandardMaterial({ map: faceTexture(value), roughness: 0.32, metalness: 0.02 }));
    const geometry = new RoundedBoxGeometry(1, 1, 1, 5, 0.13);

    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -32, 0), allowSleep: false });
    const diceMat = new CANNON.Material('zar');
    const tableMat = new CANNON.Material('masa');
    const wallMat = new CANNON.Material('duvar');
    world.addContactMaterial(new CANNON.ContactMaterial(diceMat, wallMat, { friction: 0.1, restitution: 0.22 }));
    world.addContactMaterial(new CANNON.ContactMaterial(diceMat, tableMat, { friction: 0.32, restitution: 0.38 }));
    world.addContactMaterial(new CANNON.ContactMaterial(diceMat, diceMat, { friction: 0.2, restitution: 0.45 }));
    const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane(), material: tableMat });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    world.addBody(ground);
    // Dört görünmez duvar; yerleri ekran oranına göre ayarlanır
    const walls = [0, 1, 2, 3].map(() => {
      const wall = new CANNON.Body({ mass: 0, shape: new CANNON.Plane(), material: wallMat });
      world.addBody(wall);
      return wall;
    });

    let half = { w: 5, d: DEPTH };
    let dice = [];
    let frame = 0;
    let rolling = false;
    let startedAt = 0;
    let lastBuzz = 0;
    let lastTime = 0;
    let stillSince = 0;
    let nudges = 0;

    const draw = () => renderer.render(scene, camera);

    const placeWalls = () => {
      walls[0].position.set(-half.w, 0, 0);
      walls[0].quaternion.setFromEuler(0, Math.PI / 2, 0);
      walls[1].position.set(half.w, 0, 0);
      walls[1].quaternion.setFromEuler(0, -Math.PI / 2, 0);
      walls[2].position.set(0, 0, -half.d);
      walls[2].quaternion.setFromEuler(0, 0, 0);
      walls[3].position.set(0, 0, half.d);
      walls[3].quaternion.setFromEuler(0, Math.PI, 0);
    };

    const resize = () => {
      const width = el.clientWidth || 1;
      const height = el.clientHeight || 1;
      renderer.setSize(width, height, false);
      const aspect = width / height;
      camera.aspect = aspect;
      // Dar ekranda masa derinliği sabit kalır, kamera yükselip genişliği sığdırır
      const layout = layoutFor(aspect, camera.fov);
      half = layout.half;
      camera.position.set(0, layout.height, layout.height * 0.22);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      placeWalls();
      for (const die of dice) {
        die.body.position.x = Math.max(-half.w + 1, Math.min(half.w - 1, die.body.position.x));
        die.mesh.position.copy(die.body.position);
      }
      draw();
    };

    const sync = () => {
      for (const die of dice) {
        die.mesh.position.copy(die.body.position);
        die.mesh.quaternion.copy(die.body.quaternion);
      }
    };

    const build = (n, shown) => {
      for (const die of dice) {
        scene.remove(die.mesh);
        world.removeBody(die.body);
      }
      const size = n > 4 ? 1.05 : n > 2 ? 1.2 : 1.4;
      const gap = size * 1.45;
      const perRow = n > 3 ? Math.ceil(n / 2) : n;
      dice = Array.from({ length: n }, (_, i) => {
        const mesh = new THREE.Mesh(geometry, materials);
        mesh.scale.setScalar(size);
        mesh.castShadow = true;
        scene.add(mesh);
        const body = new CANNON.Body({
          mass: 1,
          shape: new CANNON.Box(new CANNON.Vec3(size / 2, size / 2, size / 2)),
          material: diceMat,
          angularDamping: 0.12,
          linearDamping: 0.08,
        });
        const row = Math.floor(i / perRow);
        const inRow = Math.min(perRow, n - row * perRow);
        const col = i - row * perRow;
        body.position.set((col - (inRow - 1) / 2) * gap, size / 2, (row - (n > 3 ? 0.5 : 0)) * gap);
        const [x, y, z, w] = uprightFor(shown?.[i] || 1, (i * 0.7 - 0.5) * 0.6);
        body.quaternion.set(x, y, z, w);
        body.addEventListener('collide', (event) => {
          const hit = Math.abs(event.contact.getImpactVelocityAlongNormal());
          const now = performance.now();
          if (hit > 5 && now - lastBuzz > 90) {
            lastBuzz = now;
            handlers.current.onImpact?.(hit);
          }
        });
        world.addBody(body);
        return { mesh, body, size };
      });
      sync();
      draw();
    };

    const read = () => dice.map((die) => topFace(die.body.quaternion));

    const tick = (time) => {
      const dt = Math.min(0.05, (time - lastTime) / 1000 || 1 / 60);
      lastTime = time;
      world.step(1 / 120, dt, 6);
      sync();
      draw();
      const elapsed = time - startedAt;
      // Fizik motorunun uykusunu beklemek uzun sürüyor; zarlar çeyrek saniye kıpırdamazsa durmuş sayılır
      const moving = dice.some((die) => die.body.velocity.lengthSquared() > 0.02 || die.body.angularVelocity.lengthSquared() > 0.05);
      if (moving) stillSince = time;
      if (time - stillSince > 250 || elapsed > 5500) {
        const faces = read();
        // Duvara ya da başka zara yaslanıp eğik kalan zar dürtülür (atış başına en çok iki kez)
        const tilted = dice.filter((_, i) => faces[i].flat < 0.94);
        if (tilted.length && nudges < 2 && elapsed < 5500) {
          nudges += 1;
          stillSince = time;
          for (const die of tilted) {
            // Masanın ortasına doğru zıplar ki yaslandığı şeyden kurtulsun
            const { x, z } = die.body.position;
            const away = Math.hypot(x, z) || 1;
            die.body.velocity.set((-x / away) * 4 + (Math.random() - 0.5) * 2, 7, (-z / away) * 4 + (Math.random() - 0.5) * 2);
            die.body.angularVelocity.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);
          }
        } else {
          rolling = false;
          handlers.current.onSettle?.(faces.map((f) => f.value));
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };

    const toss = () => {
      cancelAnimationFrame(frame);
      const side = Math.random() < 0.5 ? -1 : 1;
      dice.forEach((die, i) => {
        const { body } = die;
        body.position.set(-side * (half.w - 1.2) + (Math.random() - 0.5), 2.2 + i * 0.9, (Math.random() - 0.5) * (half.d * 1.1));
        body.quaternion.setFromEuler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
        body.velocity.set(side * (7 + Math.random() * 5), -2 - Math.random() * 3, (Math.random() - 0.5) * 9);
        body.angularVelocity.set((Math.random() - 0.5) * 34, (Math.random() - 0.5) * 34, (Math.random() - 0.5) * 34);
      });
      rolling = true;
      startedAt = lastTime = stillSince = performance.now();
      nudges = 0;
      frame = requestAnimationFrame(tick);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    api.current = { build, toss, isRolling: () => rolling };
    build(first.current.length, first.current);

    return () => {
      api.current = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      geometry.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      for (const material of materials) {
        material.map.dispose();
        material.dispose();
      }
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  const built = useRef(count);
  useEffect(() => {
    if (built.current === count) return;
    built.current = count;
    api.current?.build(count, values);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnızca zar sayısı değişince yeniden dizilir
  }, [count]);

  const thrown = useRef(throwId);
  useEffect(() => {
    if (thrown.current === throwId) return;
    thrown.current = throwId;
    api.current?.toss();
  }, [throwId]);

  return <div ref={host} className="tk-dice3d" aria-hidden />;
}
