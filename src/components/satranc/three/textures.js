import * as THREE from 'three';

/** Malzemeler tuvale çizilir: ahşap damarı, mermer damarı. Görsel dosyası indirilmez. */
function random(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const canvas = (w, h) => {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return [el, el.getContext('2d')];
};

/** Dikey damarlı ahşap. tones: [zemin, koyu damar, açık damar] */
function paintWood(ctx, x0, y0, w, h, [base, dark, light], rand, density = 1) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, w, h);
  ctx.clip();
  ctx.fillStyle = base;
  ctx.fillRect(x0, y0, w, h);
  // Geniş ton dalgaları
  for (let i = 0; i < 7; i += 1) {
    const x = x0 + rand() * w;
    const g = ctx.createLinearGradient(x - w * 0.18, 0, x + w * 0.18, 0);
    g.addColorStop(0, 'transparent');
    g.addColorStop(0.5, rand() > 0.5 ? dark : light);
    g.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, w, h);
  }
  const bend = (rand() - 0.5) * w * 0.3;
  const phase = rand() * 6;
  for (let i = 0; i < w * 0.55 * density; i += 1) {
    const x = x0 + rand() * w * 1.3 - w * 0.15;
    ctx.globalAlpha = 0.05 + rand() * 0.2;
    ctx.strokeStyle = rand() > 0.3 ? dark : light;
    ctx.lineWidth = 0.5 + rand() * 1.5;
    ctx.beginPath();
    for (let t = 0; t <= 8; t += 1) {
      const px = x + Math.sin(t * 0.55 + phase) * bend * 0.35 + Math.sin(t * 1.7 + x * 0.02) * 1.6;
      if (t) ctx.lineTo(px, y0 + (h * t) / 8);
      else ctx.moveTo(px, y0);
    }
    ctx.stroke();
  }
  // Gözenekler
  ctx.fillStyle = dark;
  for (let i = 0; i < w * h * 0.0035 * density; i += 1) {
    ctx.globalAlpha = 0.12 + rand() * 0.2;
    ctx.fillRect(x0 + rand() * w, y0 + rand() * h, 1, 3 + rand() * 9);
  }
  ctx.restore();
}

function paintMarble(ctx, x0, y0, w, h, [base, vein, cloud], rand) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, w, h);
  ctx.clip();
  ctx.fillStyle = base;
  ctx.fillRect(x0, y0, w, h);
  for (let i = 0; i < 9; i += 1) {
    const [x, y, r] = [x0 + rand() * w, y0 + rand() * h, (0.2 + rand() * 0.4) * w];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, cloud);
    g.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, w, h);
  }
  ctx.strokeStyle = vein;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i += 1) {
    let [x, y] = [x0 + rand() * w, y0 - 10];
    let a = Math.PI / 2 + (rand() - 0.5) * 1.5;
    const strong = i < 3;
    while (y < y0 + h + 10 && x > x0 - w && x < x0 + w * 2) {
      const nx = x + Math.cos(a) * 9;
      const ny = y + Math.abs(Math.sin(a)) * 9;
      ctx.globalAlpha = (strong ? 0.38 : 0.14) * (0.4 + rand() * 0.6);
      ctx.lineWidth = (strong ? 2.2 : 1) * (0.4 + rand());
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      [x, y] = [nx, ny];
      a += (rand() - 0.5) * 0.7;
    }
  }
  ctx.restore();
}

const PAINT = { wood: paintWood, marble: paintMarble };

const finish = (el, aniso = 8) => {
  const map = new THREE.CanvasTexture(el);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = aniso;
  return map;
};

/** Taşın üstüne sarılan doku */
export function pieceTexture({ kind, tones }, seed) {
  const [el, ctx] = canvas(512, 512);
  PAINT[kind](ctx, 0, 0, 512, 512, tones, random(seed), 0.8);
  const map = finish(el);
  map.wrapS = THREE.MirroredRepeatWrapping;
  map.wrapT = THREE.MirroredRepeatWrapping;
  return map;
}

/** Oyun alanı: her kare ayrı parçadan kesilmiş gibi kendi damarını taşır. size: çerçeve dahil kenar (kare sayısı) */
export function boardTexture(theme, size, pixels, letter = 0.22) {
  const [el, ctx] = canvas(pixels, pixels);
  const u = pixels / size;
  const rand = random(77);
  const edge = ((size - 8) / 2) * u;
  PAINT[theme.frame.kind](ctx, 0, 0, pixels, pixels, theme.frame.tones, rand, 0.5);
  // Oyun alanını saran ince kakma şerit
  ctx.strokeStyle = theme.inlay;
  ctx.lineWidth = u * 0.035;
  ctx.strokeRect(edge - u * 0.07, edge - u * 0.07, u * 8.14, u * 8.14);
  for (let r = 0; r < 8; r += 1)
    for (let c = 0; c < 8; c += 1) {
      const tones = (r + c) % 2 ? theme.dark : theme.light;
      PAINT[theme.kind](ctx, edge + c * u, edge + r * u, u, u, tones, rand);
    }
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = '#140b06';
  ctx.lineWidth = Math.max(1, u * 0.008);
  for (let i = 0; i <= 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(edge + i * u, edge);
    ctx.lineTo(edge + i * u, edge + 8 * u);
    ctx.moveTo(edge, edge + i * u);
    ctx.lineTo(edge + 8 * u, edge + i * u);
    ctx.stroke();
  }
  // Harf ve rakamlar iki oyuncuya da düz bakar
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = theme.inlay;
  ctx.font = `600 ${u * letter}px Figtree, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const write = (text, x, y, turned) => {
    ctx.save();
    ctx.translate(x, y);
    if (turned) ctx.rotate(Math.PI);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };
  const off = edge / 2 - u * 0.03;
  for (let i = 0; i < 8; i += 1) {
    const at = edge + (i + 0.5) * u;
    write('abcdefgh'[i], at, pixels - off, false);
    write('abcdefgh'[i], at, off, true);
    write(String(8 - i), off, at, false);
    write(String(8 - i), pixels - off, at, true);
  }
  return finish(el, 16);
}

export function plainTexture({ kind, tones }, seed, repeat = 1) {
  const [el, ctx] = canvas(1024, 1024);
  PAINT[kind](ctx, 0, 0, 1024, 1024, tones, random(seed), 0.6);
  const map = finish(el, 16);
  map.wrapS = THREE.MirroredRepeatWrapping;
  map.wrapT = THREE.MirroredRepeatWrapping;
  map.repeat.set(repeat, repeat);
  return map;
}

/** Yumuşak kenarlı daire: taş altı gölgesi, hedef noktası ve ışık lekesi için */
export function discTexture(stops) {
  const [el, ctx] = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finish(el);
}
