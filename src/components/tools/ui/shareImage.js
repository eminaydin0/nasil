const COLORS = ['#c5301f', '#1d5fa9', '#26201a', '#b97800', '#1b7a4b', '#7a3aa0'];
const FONT = "Manrope, system-ui, 'Segoe UI', sans-serif";

function fit(ctx, text, maxWidth) {
  let value = String(text);
  if (ctx.measureText(value).width <= maxWidth) return value;
  while (value.length > 1 && ctx.measureText(`${value}…`).width > maxWidth) value = value.slice(0, -1);
  return `${value}…`;
}

function tile(ctx, x, y, w, h, r) {
  ctx.fillStyle = '#cdb98f';
  ctx.beginPath();
  ctx.roundRect(x, y + 12, w, h, r);
  ctx.fill();
  ctx.fillStyle = '#f7eedc';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** Skoru 1080 px genişliğinde PNG'ye çizer: masa üstünde taşlar. */
export async function drawShareImage({ tool, heading, sub, rows, path, highlight }) {
  await document.fonts?.ready;
  const shown = rows.slice(0, 10);
  const rowH = 128;
  const extra = highlight ? 214 : 0; // öne çıkan cevap kutusu
  const height = 400 + extra + shown.length * rowH + 130;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const glow = ctx.createRadialGradient(540, 0, 80, 540, 0, height);
  glow.addColorStop(0, '#3a2a1c');
  glow.addColorStop(1, '#120f0c');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, height);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ff8a45';
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText(tool, 72, 112);
  ctx.fillStyle = '#fbf6ee';
  ctx.font = `800 78px ${FONT}`;
  ctx.fillText(fit(ctx, heading, 936), 72, 212);
  if (sub) {
    ctx.fillStyle = '#b9ad9e';
    ctx.font = `600 38px ${FONT}`;
    ctx.fillText(fit(ctx, sub, 936), 72, 274);
  }

  if (highlight) {
    const y = 322;
    ctx.fillStyle = 'rgba(255, 138, 69, 0.14)';
    ctx.strokeStyle = '#ff8a45';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(72, y, 936, 184, 26);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff8a45';
    ctx.font = `800 32px ${FONT}`;
    ctx.fillText(fit(ctx, `😂 ${highlight.label}`, 872), 106, y + 54);
    ctx.fillStyle = '#fbf6ee';
    ctx.font = `800 62px ${FONT}`;
    ctx.fillText(fit(ctx, `“${highlight.text}”`, 872), 106, y + 122);
    if (highlight.meta) {
      ctx.fillStyle = '#b9ad9e';
      ctx.font = `600 30px ${FONT}`;
      ctx.fillText(fit(ctx, highlight.meta, 872), 106, y + 164);
    }
  }

  shown.forEach((row, i) => {
    const y = 336 + extra + i * rowH;
    tile(ctx, 72, y, 936, 98, 20);
    ctx.fillStyle = COLORS[(row.color ?? i) % COLORS.length];
    ctx.beginPath();
    ctx.roundRect(94, y + 22, 14, 54, 6);
    ctx.fill();
    ctx.fillStyle = '#231c13';
    ctx.font = `800 46px ${FONT}`;
    ctx.fillText(fit(ctx, `${row.lead ? '🏆 ' : ''}${row.name}`, row.value === undefined ? 840 : 600), 134, y + 65);
    if (row.value !== undefined) {
      ctx.textAlign = 'right';
      ctx.font = `800 58px ${FONT}`;
      ctx.fillText(String(row.value), 976, y + 70);
      ctx.textAlign = 'left';
    }
  });

  ctx.fillStyle = '#fbf6ee';
  ctx.font = `700 36px ${FONT}`;
  ctx.fillText(`kuraline.xyz${path}`, 72, height - 62);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG üretilemedi'))), 'image/png');
  });
}
