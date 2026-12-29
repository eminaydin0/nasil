import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { TAU, pegCount, sliceAt, stepWheel } from './wheelMath';

/**
 * Üç boyutlu şans çarkı: stüdyoda duran gerçek bir nesne gibi kurulur.
 * Her dilim ayrı, kenarı pahlı, mat boyalı bir parçadır; çerçeve ve çiviler ortamı yansıtan altındır;
 * spot ışığı arkadaki duvara gerçek gölge düşürür, her ampulün kendi küçük halesi vardır.
 * Çark tam karşıdan görünür ve çerçeveyi doldurur. Renkler ve yazılar her an net kalmalıdır:
 * bu yüzden tüm görüntüye yayılan parlama (bloom) ve dilimlerde ayna gibi cila yoktur.
 *
 * Sonucu çarkın kendi dönüşü belirler: hız sürtünmeyle düşer, çiviler dili tıkırdatır,
 * çark durduğunda okun altındaki dilim kazanır: öne çıkar, öbür dilimler kararır.
 *
 * items / colors: dilimler. spinId her arttığında çark fırlatılır; parmakla sürükleyip bırakmak da fırlatır.
 * onStart: dönüş başladı. onResult(index): çark durdu. onTick(hız): çivi dile vurdu (ses ve titreşim için).
 * onPass(index): okun altına yeni bir dilim geldi (dönerken adını göstermek için).
 * onFail: WebGL açılamazsa.
 */
const R = 2;
const INNER = 0.42;
const DEPTH = 0.16;
const BULBS = 24;
const LABEL = 1.04; // yazı şeridinin boyu: çivilerle göbeğin arasına sığar
const BACKDROP = 0x120e0b;
const LIGHT_SLICES = new Set(['#f0e4cb', '#e09a1a']);

/** Dilimin üstüne boyanmış yazı: saydam zeminli küçük bir doku. */
function labelTexture(text, dark, count) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const room = count > 14 ? 15 : count > 8 ? 13 : 11;
  const label = text.length > room ? `${text.slice(0, room - 1)}…` : text;
  ctx.font = '800 84px Manrope, system-ui, sans-serif';
  const scale = Math.min(1, 480 / ctx.measureText(label).width);
  ctx.font = `800 ${Math.floor(84 * scale)}px Manrope, system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = dark ? '#231c13' : '#ffffff';
  ctx.fillText(label, 500, 68);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Ampulün halesi: yalnızca ampulün çevresini aydınlatan yumuşak bir leke. */
function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255, 214, 150, 0.9)');
  fade.addColorStop(0.35, 'rgba(255, 170, 70, 0.28)');
  fade.addColorStop(1, 'rgba(255, 150, 40, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Tek dilimin biçimi: halka parçası. Saat yönünde tepeden başlayan index'inci dilim. */
function wedgeShape(index, count) {
  const slice = TAU / count;
  const gap = count > 1 ? Math.min(0.012, slice * 0.08) : 0;
  const from = Math.PI / 2 - (index + 1) * slice + gap;
  const to = Math.PI / 2 - index * slice - gap;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, R, from, to, false);
  shape.absarc(0, 0, INNER, to, from, true);
  shape.closePath();
  return shape;
}

export default function Wheel3D({ items, colors, spinId, onStart, onResult, onTick, onPass, onFail }) {
  const host = useRef(null);
  const api = useRef(null);
  const handlers = useRef({ onStart, onResult, onTick, onPass, onFail });
  const first = useRef({ items, colors });

  useEffect(() => {
    handlers.current = { onStart, onResult, onTick, onPass, onFail };
  });

  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      handlers.current.onFail?.();
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Nötr ton eşleme: boyanın rengi olduğu gibi kalır, parlak yerler beyaza kaçıp soldurmaz
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    el.appendChild(renderer.domElement);

    const trash = [];
    const keep = (item) => {
      trash.push(item);
      return item;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BACKDROP);
    // Stüdyo ortamı: altın ve cila bu ortamı yansıtır, "render" hissini veren budur
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envMap = keep(pmrem.fromScene(room, 0.04).texture);
    scene.environment = envMap;
    scene.environmentIntensity = 0.16;
    room.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);

    const spot = new THREE.SpotLight(0xfff0d8, 62, 34, 0.42, 0.7, 1.6);
    // Işık yandan ve yukarıdan gelir; karşıdan gelseydi cila ayna gibi parlayıp renkleri soldururdu
    spot.position.set(-7.5, 8.5, 7.5);
    spot.target.position.set(0, 0, 0);
    spot.castShadow = true;
    // Telefonda gölge dokusu küçülür; fark görünmez, işlem yarıya iner
    const shadowSize = window.innerWidth < 600 ? 1024 : 2048;
    spot.shadow.mapSize.set(shadowSize, shadowSize);
    spot.shadow.bias = -0.0005;
    spot.shadow.normalBias = 0.02;
    spot.shadow.radius = 5;
    scene.add(spot, spot.target);
    const rimLight = new THREE.PointLight(0xff7a1a, 16, 14, 1.8);
    rimLight.position.set(4.2, 1.5, 1.2);
    scene.add(rimLight);
    const fill = new THREE.PointLight(0x9fc0ff, 5, 16, 1.8);
    fill.position.set(5, -1, 6);
    scene.add(fill);

    const gold = keep(new THREE.MeshPhysicalMaterial({ color: 0xd9a544, metalness: 1, roughness: 0.2, clearcoat: 0.4, clearcoatRoughness: 0.2 }));
    const chrome = keep(new THREE.MeshPhysicalMaterial({ color: 0xf3e3bd, metalness: 1, roughness: 0.12 }));
    const lacquer = keep(new THREE.MeshPhysicalMaterial({ color: 0x17110c, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.12 }));
    const add = (parent, geometry, material, { cast = true, receive = false } = {}) => {
      const mesh = new THREE.Mesh(keep(geometry), material);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      parent.add(mesh);
      return mesh;
    };

    // Arka duvar: çarkın gölgesi buraya düşer, derinliği veren budur
    const wall = add(scene, new THREE.PlaneGeometry(40, 40), keep(new THREE.MeshStandardMaterial({ color: 0x120e0b, roughness: 0.95 })), { cast: false, receive: true });
    wall.position.z = -0.95;

    // Çarkın duran kısmı: kalın altın çerçeve, arka tabla, ampuller, dil
    const stage = new THREE.Group();
    scene.add(stage);
    const bezelProfile = [
      [R + 0.04, -0.2], [R + 0.36, -0.2], [R + 0.42, -0.08], [R + 0.42, 0.1], [R + 0.34, 0.22], [R + 0.2, 0.26], [R + 0.08, 0.2], [R + 0.04, 0.08],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const bezel = add(stage, new THREE.LatheGeometry(bezelProfile, 96), gold, { receive: true });
    bezel.rotation.x = Math.PI / 2;
    const backPlate = add(stage, new THREE.CylinderGeometry(R + 0.36, R + 0.36, 0.1, 72), lacquer);
    backPlate.rotation.x = Math.PI / 2;
    backPlate.position.z = -0.22;

    const glowMap = keep(glowTexture());
    const bulbGeo = keep(new THREE.SphereGeometry(0.075, 18, 14));
    const socketGeo = keep(new THREE.CylinderGeometry(0.095, 0.11, 0.05, 16));
    const bulbs = Array.from({ length: BULBS }, (_, i) => {
      const a = (i / BULBS) * TAU;
      const x = Math.sin(a) * (R + 0.23);
      const y = Math.cos(a) * (R + 0.23);
      const socket = new THREE.Mesh(socketGeo, chrome);
      socket.rotation.x = Math.PI / 2;
      socket.position.set(x, y, 0.27);
      stage.add(socket);
      const material = keep(new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffb347, emissiveIntensity: 1, roughness: 0.25 }));
      const mesh = new THREE.Mesh(bulbGeo, material);
      mesh.position.set(x, y, 0.33);
      stage.add(mesh);
      const halo = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glowMap, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })));
      halo.position.set(x, y, 0.36);
      stage.add(halo);
      return { material, halo };
    });

    const flapper = new THREE.Group();
    flapper.position.set(0, R + 0.42, 0.42);
    stage.add(flapper);
    const tongue = new THREE.Shape();
    tongue.moveTo(-0.15, 0.04);
    tongue.quadraticCurveTo(0, 0.14, 0.15, 0.04);
    tongue.lineTo(0.02, -0.6);
    tongue.quadraticCurveTo(0, -0.64, -0.02, -0.6);
    tongue.closePath();
    const tongueMesh = add(flapper, new THREE.ExtrudeGeometry(tongue, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 4 }), keep(new THREE.MeshPhysicalMaterial({ color: 0xc5301f, roughness: 0.55 })));
    tongueMesh.position.z = -0.035;
    add(flapper, new THREE.SphereGeometry(0.11, 24, 16), gold).position.z = 0.05;
    const bracket = add(stage, new THREE.CylinderGeometry(0.09, 0.09, 0.3, 16), gold);
    bracket.rotation.x = Math.PI / 2;
    bracket.position.set(0, R + 0.42, 0.28);

    // Dönen kısım
    const wheel = new THREE.Group();
    stage.add(wheel);
    const core = add(wheel, new THREE.CylinderGeometry(R + 0.02, R + 0.02, 0.14, 96), lacquer, { receive: true });
    core.rotation.x = Math.PI / 2;
    core.position.z = -0.09;
    // Göbek: kubbeli altın kapak, ortasında kırmızı taş
    // Noktalar dıştan içe sıralı: yüzeyin dışı kameraya bakar
    const hubProfile = [[0.58, -0.04], [0.56, 0.02], [0.5, 0.03], [0.42, 0.14], [0.3, 0.24], [0.16, 0.29], [0, 0.3]].map(([x, y]) => new THREE.Vector2(x, y));
    const hub = add(wheel, new THREE.LatheGeometry(hubProfile, 64), gold);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = DEPTH;
    const jewel = add(wheel, new THREE.SphereGeometry(0.13, 32, 20), keep(new THREE.MeshPhysicalMaterial({ color: 0xb3161a, roughness: 0.05, metalness: 0, clearcoat: 1, transmission: 0.35, thickness: 0.4, ior: 1.6 })));
    jewel.scale.z = 0.6;
    jewel.position.z = DEPTH + 0.3;

    const pegGeo = keep(new THREE.CapsuleGeometry(0.05, 0.1, 6, 16));
    const labelGeo = keep(new THREE.PlaneGeometry(LABEL, LABEL / 4));
    let slices = []; // { mesh, material, label }
    let pegMeshes = [];

    let count = 0;
    let pegs = 0;
    let angle = 0;
    let speed = 0;
    let spinning = false;
    let frame = 0;
    let lastTime = 0;
    let bend = 0; // dilin açısı
    let bendSpeed = 0;
    let winAt = 0;
    let winner = -1;
    let zoom = 0; // 0 uzak, 1 yakın
    let drag = null;
    let bounced = false;
    let distance = 11;
    let under = -1; // okun altındaki dilim
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; // hareket azaltma açıksa kamera yerinde kalır

    const clearSlices = () => {
      for (const { mesh, material, label } of slices) {
        mesh.remove(label);
        wheel.remove(mesh);
        mesh.geometry.dispose();
        material.dispose();
        label.material.map.dispose();
        label.material.dispose();
      }
      for (const mesh of pegMeshes) wheel.remove(mesh);
      slices = [];
      pegMeshes = [];
    };

    const setItems = (list, palette) => {
      clearSlices();
      count = list.length;
      pegs = pegCount(count);
      const slice = TAU / Math.max(1, count);
      slices = list.map((text, i) => {
        const color = palette[i];
        // Mat boya: ışık yüzeyde ayna gibi parlamaz, renk her açıdan doygun kalır
        const material = new THREE.MeshStandardMaterial({ color, roughness: 0.72, envMapIntensity: 0.6 });
        const paint = new THREE.Color(color);
        const geometry = new THREE.ExtrudeGeometry(wedgeShape(i, count), { depth: DEPTH, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 3, curveSegments: Math.max(6, Math.ceil(72 / count)) });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        wheel.add(mesh);
        // Yazı dilimin üstüne boyanmış gibi durur ve dilimle birlikte hareket eder
        const label = new THREE.Mesh(labelGeo, new THREE.MeshBasicMaterial({ map: labelTexture(text, LIGHT_SLICES.has(color), count), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
        const mid = Math.PI / 2 - (i + 0.5) * slice;
        const scale = count > 14 ? 0.78 : count > 8 ? 0.9 : 1;
        label.scale.setScalar(scale);
        const centre = R - 0.36 - (LABEL * scale) / 2;
        label.position.set(Math.cos(mid) * centre, Math.sin(mid) * centre, DEPTH + 0.026);
        label.rotation.z = mid;
        mesh.add(label);
        return { mesh, material, label, paint, shade: 1 };
      });
      pegMeshes = Array.from({ length: pegs }, (_, i) => {
        const a = (i / pegs) * TAU;
        const mesh = new THREE.Mesh(pegGeo, gold);
        mesh.castShadow = true;
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(Math.sin(a) * (R - 0.11), Math.cos(a) * (R - 0.11), DEPTH + 0.09);
        wheel.add(mesh);
        return mesh;
      });
      winner = -1;
      winAt = 0;
    };

    const centre = new THREE.Vector3();
    const place = (time) => {
      // Tam karşıdan; yalnızca hafifçe geri yatık ve çok az salınır ki kalınlığı ve parlamaları okunsun
      stage.rotation.y = Math.sin(time / 2600) * 0.06;
      stage.rotation.x = -0.08;
      // Seçim anı: çark yavaşladıkça kamera dile ve altındaki dilime doğru iyice sokulur,
      // kazanan belli olunca bir süre orada kalır, sonra geri çekilir
      let target = 0;
      if (calm) target = 0;
      else if (spinning) target = Math.min(1, Math.max(0, (6.5 - Math.abs(speed)) / 5));
      else if (winAt && time - winAt < 2600) target = 1;
      zoom += (target - zoom) * (target > zoom ? 0.05 : 0.03);
      const near = zoom * zoom * (3 - 2 * zoom); // yumuşak giriş çıkış
      const lookY = 0.12 + near * (R * 0.66 - 0.12);
      camera.position.set(0, 0.12 + near * (R * 0.56 - 0.12), distance * (1 - near * 0.54));
      camera.lookAt(0, lookY, 0);
      wheel.rotation.z = -angle;
      flapper.rotation.z = bend;
    };

    const light = (time) => {
      const sinceWin = winAt ? time - winAt : -1;
      const celebrating = sinceWin >= 0 && sinceWin < 2800;
      const chase = (time / 1000) * (spinning ? 3 + Math.abs(speed) * 1.4 : 1.1);
      bulbs.forEach(({ material, halo }, i) => {
        let level;
        if (celebrating) level = (i + Math.floor(sinceWin / 200)) % 2 ? 0.15 : 1; // kazanınca sırayla yanıp söner
        else if (spinning) level = ((i - Math.floor(chase)) % 4 + 4) % 4 === 0 ? 1 : 0.12; // dönerken koşan ışık
        else level = 0.4 + 0.3 * Math.sin(chase + i * 0.55);
        material.emissiveIntensity = 0.15 + level * 1.1;
        halo.material.opacity = level * 0.75;
        halo.scale.setScalar(0.34 + level * 0.22);
      });
      const decided = winner >= 0 && sinceWin >= 0;
      for (let i = 0; i < slices.length; i += 1) {
        const item = slices[i];
        const won = decided && i === winner;
        // Kazanan dilim öne çıkar, ötekiler kararır: göz doğrudan kazanana gider, renk solmaz
        const lift = won ? Math.min(1, sinceWin / 260) : 0;
        item.mesh.position.z += (lift * 0.14 - item.mesh.position.z) * 0.25;
        const shade = decided && !won ? 0.3 : 1;
        if (Math.abs(item.shade - shade) > 0.002) {
          item.shade += (shade - item.shade) * 0.12;
          item.material.color.copy(item.paint).multiplyScalar(item.shade);
          item.label.material.color.setScalar(item.shade);
        }
      }
    };

    const tick = (time) => {
      const dt = Math.min(0.05, (time - lastTime) / 1000 || 1 / 60);
      lastTime = time;
      if (spinning && !drag) {
        // Küçük adımlarla ilerle ki hızlı dönüşte çivi atlanmasın
        for (let i = 0; i < 4; i += 1) {
          const next = stepWheel({ angle, speed, bounced }, dt / 4, pegs);
          bounced = next.bounced;
          if (next.ticks) {
            bendSpeed += Math.sign(speed) * Math.min(14, 3 + Math.abs(speed) * 0.9);
            handlers.current.onTick?.(Math.abs(speed));
          }
          angle = next.angle;
          speed = next.speed;
        }
        const now = sliceAt(angle, count);
        if (now !== under) {
          under = now;
          handlers.current.onPass?.(now);
        }
        if (speed === 0) {
          spinning = false;
          winner = sliceAt(angle, count);
          winAt = time;
          handlers.current.onResult?.(winner);
        }
      }
      // Dil: yaylı sarkaç
      bendSpeed += (-bend * 260 - bendSpeed * 16) * dt;
      bend = Math.max(-0.7, Math.min(0.7, bend + bendSpeed * dt));
      place(time);
      light(time);
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };

    const launch = (velocity) => {
      if (spinning || count < 2) return;
      winAt = 0;
      winner = -1;
      speed = velocity;
      bounced = false;
      spinning = true;
      handlers.current.onStart?.();
    };
    const randomSpeed = () => 15 + Math.random() * 9;

    // Parmakla çevirme: sürükle, bırak; yalnızca dokunup bırakmak da çevirir
    const pointerAngle = (event) => {
      const box = el.getBoundingClientRect();
      centre.set(0, 0, 0).project(camera);
      const cx = box.left + ((centre.x + 1) / 2) * box.width;
      const cy = box.top + ((1 - centre.y) / 2) * box.height;
      return Math.atan2(event.clientY - cy, event.clientX - cx);
    };
    const onDown = (event) => {
      if (spinning || count < 2) return;
      drag = { last: pointerAngle(event), moved: 0, velocity: 0, time: performance.now() };
      el.setPointerCapture?.(event.pointerId);
      winAt = 0;
      winner = -1;
    };
    const onMove = (event) => {
      if (!drag) return;
      const now = performance.now();
      const current = pointerAngle(event);
      let delta = current - drag.last;
      if (delta > Math.PI) delta -= TAU;
      if (delta < -Math.PI) delta += TAU;
      const before = Math.floor(angle / (TAU / Math.max(1, pegs)));
      angle += delta;
      if (pegs && Math.floor(angle / (TAU / pegs)) !== before) {
        bendSpeed += Math.sign(delta) * 5;
        handlers.current.onTick?.(2);
      }
      const dt = Math.max(0.008, (now - drag.time) / 1000);
      drag.velocity = drag.velocity * 0.6 + (delta / dt) * 0.4;
      drag.moved += Math.abs(delta);
      drag.last = current;
      drag.time = now;
    };
    const onUp = () => {
      if (!drag) return;
      const { moved, velocity, time } = drag;
      drag = null;
      const fresh = performance.now() - time < 120;
      if (moved < 0.06) launch(randomSpeed());
      else if (fresh && Math.abs(velocity) > 3) launch(Math.max(-30, Math.min(30, velocity * 1.15)));
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);

    const resize = () => {
      const width = el.clientWidth || 1;
      const height = el.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Çerçeve, dil ve ampuller tam sığacak kadar geri çekil (dar ekranda genişliğe göre)
      const need = R + 0.72;
      distance = need / Math.tan((camera.fov * Math.PI) / 360) / Math.min(1, camera.aspect);
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    setItems(first.current.items, first.current.colors);
    api.current = { setItems, spin: () => launch(randomSpeed()) };
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
    // Sekme arkadayken boşuna çizme
    const onVisible = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) {
        lastTime = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      api.current = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisible);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      clearSlices();
      for (const item of trash) item.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  const shownKey = useRef(items.join('\u0001'));
  useEffect(() => {
    const key = items.join('\u0001');
    if (shownKey.current === key) return;
    shownKey.current = key;
    api.current?.setItems(items, colors);
  }, [items, colors]);

  const spun = useRef(spinId);
  useEffect(() => {
    if (spun.current === spinId) return;
    spun.current = spinId;
    api.current?.spin();
  }, [spinId]);

  return <div ref={host} className="tk-wheel3d" aria-hidden />;
}
