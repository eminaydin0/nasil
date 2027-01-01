/**
 * Düz tahtanın görsellerini üç boyutlu takımdan çeker (public/media/satranc/*.webp).
 * Taş ya da takım değişince: `npm run dev` açıkken /scripts/satranc-gorseller/index.html sayfasını aç,
 * window.gorseller ({ ad: dataURL }) içindekileri webp olarak kaydet. Siteye derlenmez.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createPieceGeometries } from '/src/components/satranc/three/pieces.js';
import { boardTexture, pieceTexture } from '/src/components/satranc/three/textures.js';
import { THEMES } from '/src/components/satranc/three/themes.js';

const SIZE = 256;
// Uzun taşlar basılır, kısalar biraz büyür: küçük karede hepsi dolgun görünür
const SHAPE = { p: [1.1, 1.1], r: [1.02, 1.04], n: [1.04, 1.02], b: [1.06, 0.92], q: [1.05, 0.8], k: [1.05, 0.72] };
// Düz tahtada koyu taş koyu karede kaybolmasın: kareler üç boyutludakinden açık
const FLAT = {
  ahsap: { light: ['#d9b27c', '#a87a47', '#ecd0a2'], dark: ['#9a6236', '#68391a', '#b67e4b'] },
  mermer: { light: ['#cfc8ba', '#978d7d', '#e6e0d4'], dark: ['#6a8f80', '#b5cabe', '#4f7365'] },
  metal: { light: ['#a8a39a', '#837e76', '#c4bfb6'], dark: ['#45474e', '#2c2e33', '#5d6068'] },
};

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(SIZE * 2, SIZE * 2, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
const key = new THREE.DirectionalLight(0xffe6c0, 2.6);
key.position.set(-3, 5, 4);
const rim = new THREE.DirectionalLight(0xffffff, 2.2);
rim.position.set(4, 3, -3);
scene.add(key, rim);
const W = 0.66;
const camera = new THREE.OrthographicCamera(-W, W, W, -W, 0.1, 20);
const tilt = 0.36;
camera.position.set(0, Math.sin(tilt) * 6, Math.cos(tilt) * 6);
camera.lookAt(0, 0, 0);
camera.translateY(W - 0.19);

const geometries = createPieceGeometries();
const out = {};
for (const [id, theme] of Object.entries(THEMES)) {
  scene.environmentIntensity = theme.white.metalness ? 0.95 : 0.55;
  for (const color of ['w', 'b']) {
    const t = color === 'w' ? theme.white : theme.black;
    const material = new THREE.MeshPhysicalMaterial({ map: t.kind ? pieceTexture(t, color === 'w' ? 21 : 43) : null, color: t.color ?? '#fff', metalness: t.metalness ?? 0, roughness: t.roughness + 0.06, clearcoat: t.clearcoat, clearcoatRoughness: 0.25 });
    for (const type of 'prnbqk') {
      const mesh = new THREE.Mesh(geometries[type], material);
      const [wide, tall] = SHAPE[type];
      mesh.scale.set(wide, tall, wide);
      mesh.rotation.y = type === 'n' ? Math.PI + 0.45 : type === 'b' ? -0.5 : 0;
      const group = new THREE.Group();
      group.add(mesh);
      scene.add(group);
      renderer.render(scene, camera);
      scene.remove(group);
      const canvas = document.createElement('canvas');
      canvas.width = SIZE;
      canvas.height = SIZE;
      const ctx = canvas.getContext('2d');
      // Taşın altındaki yumuşak gölge görüntüye gömülüdür
      ctx.save();
      ctx.translate(SIZE * 0.53, SIZE * 0.865);
      ctx.scale(1, 0.34);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, SIZE * 0.38);
      g.addColorStop(0, 'rgba(20,8,2,0.75)');
      g.addColorStop(0.65, 'rgba(20,8,2,0.5)');
      g.addColorStop(1, 'rgba(20,8,2,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, SIZE * 0.38, 0, 7);
      ctx.fill();
      ctx.restore();
      ctx.imageSmoothingQuality = 'high';
      // İnce koyu hat: açık taş açık karede de seçilir
      ctx.shadowColor = color === 'w' ? 'rgba(38,18,6,0.85)' : 'rgba(255,240,215,0.5)';
      ctx.shadowBlur = color === 'w' ? 5 : 4;
      ctx.drawImage(renderer.domElement, 0, 0, SIZE, SIZE);
      ctx.shadowColor = 'transparent';
      ctx.drawImage(renderer.domElement, 0, 0, SIZE, SIZE);
      out[`${id}-${color}${type}`] = canvas.toDataURL('image/png');
    }
  }
  const board = boardTexture({ ...theme, ...FLAT[id] }, 8.7, 1392, 0.25).image;
  out[`${id}-tahta`] = board.toDataURL('image/png');
}
window.gorseller = out;
document.body.append(...Object.values(out).map((src) => Object.assign(new Image(), { src, width: 120 })));
