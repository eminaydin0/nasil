import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { Confetti } from './ui/kit';
import { useStored } from './ui/hooks';
import ListEditor from './ui/ListEditor';
import { unlockAudio, vibrate } from './party/useCountdown';

// Üç boyutlu çark ayrı pakette; yalnızca bu araç açılınca iner
const Wheel3D = lazy(() => import('./three/Wheel3D'));

/** WebGL yoksa ya da kullanıcı hareket azaltmayı seçtiyse düz çark kalır. */
function canUse3d() {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl'));
  } catch {
    return false;
  }
}

/** Çivinin dile vuruşu: çok kısa, tok bir tık. Hız arttıkça incelir. */
let lastClick = 0;
function click(speed) {
  const ctx = unlockAudio();
  const now = performance.now();
  if (!ctx || now - lastClick < 28) return;
  lastClick = now;
  const length = Math.floor(ctx.sampleRate * 0.03);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1700 + Math.min(1600, speed * 90);
  filter.Q.value = 2.2;
  const gain = ctx.createGain();
  gain.gain.value = 0.5;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}

const PRESETS = [
  { label: 'Evet / Hayır', items: ['Evet', 'Hayır'] },
  { label: 'Ne oynayalım?', items: ['101', 'Batak', 'Tabu', 'Pişti', 'Tavla', 'UNO', 'Tombala', 'Sessiz Sinema'] },
  { label: 'Ceza', items: ['Şarkı söyle', 'Çay demle', '10 şınav', 'Taklit yap', 'Bulaşıkları yıka', 'Fıkra anlat'] },
  { label: 'Ne yiyelim?', items: ['Döner', 'Pizza', 'Lahmacun', 'Çiğ köfte', 'Burger', 'Ev yemeği'] },
  { label: 'Doğruluk / Cesaret', items: ['Doğruluk', 'Cesaret', 'Doğruluk', 'Cesaret'] },
];
const COLORS = ['#c5301f', '#f0e4cb', '#1d5fa9', '#e09a1a', '#1b7a4b', '#7a3aa0'];
const SPIN_MS = 4200;

function sanitize(raw) {
  const items = Array.isArray(raw?.items) ? raw.items.filter((n) => typeof n === 'string').slice(0, 24) : null;
  return { items: items ?? PRESETS[1].items };
}

function colorOf(index, total) {
  // Son dilim ilkiyle aynı renge denk gelirse yan yana iki aynı renk olur
  const c = index % COLORS.length;
  return COLORS[index === total - 1 && c === 0 && total > 1 ? 2 : c];
}

function slicePath(start, end) {
  const point = (deg) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return `${200 + 192 * Math.cos(rad)} ${200 + 192 * Math.sin(rad)}`;
  };
  return `M200 200 L${point(start)} A192 192 0 ${end - start > 180 ? 1 : 0} 1 ${point(end)} Z`;
}

export default function DecisionWheel() {
  const [{ items }, setState] = useStored('kuraline_cark_v1', sanitize);
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState(null);
  const timer = useRef(0);
  const [solid, setSolid] = useState(canUse3d);
  const [spinId, setSpinId] = useState(0);
  const [burst, setBurst] = useState(0);
  const [passing, setPassing] = useState(null); // dönerken okun altındaki seçenek
  const [sound, setSound] = useStored('kuraline_cark_ses_v1', (raw) => raw !== false);
  const palette = useMemo(() => items.map((_, i) => colorOf(i, items.length)), [items]);
  const slice = 360 / Math.max(1, items.length);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const change = (next) => {
    if (spinning) return;
    setResult(null);
    setState({ items: next });
  };

  const spin = () => {
    if (spinning || items.length < 2) return;
    if (solid) {
      unlockAudio();
      setSpinId((id) => id + 1);
      return;
    }
    const pick = Math.floor(Math.random() * items.length);
    const jitter = (Math.random() - 0.5) * slice * 0.7;
    const target = 360 - (pick * slice + slice / 2 + jitter);
    setResult(null);
    setSpinning(true);
    setAngle((a) => a + 360 * 6 + ((((target - a) % 360) + 360) % 360));
    timer.current = window.setTimeout(() => {
      setSpinning(false);
      setResult(items[pick]);
      vibrate([60, 60, 140]);
    }, SPIN_MS);
  };

  const size = items.length > 14 ? 11 : items.length > 8 ? 14 : 18;
  const room = items.length > 14 ? 15 : items.length > 8 ? 13 : 11;

  return (
    <div className="tk-split">
      <div className="tk-stack" style={{ position: 'relative' }}>
        {result ? <Confetti key={solid ? burst : angle} /> : null}
        {solid ? (
          <>
          <div className="tk-wheel tk-wheel--solid">
            <Suspense fallback={null}>
              <Wheel3D
                items={items}
                colors={palette}
                spinId={spinId}
                onStart={() => {
                  unlockAudio();
                  setResult(null);
                  setPassing(null);
                  setSpinning(true);
                }}
                onPass={(index) => setPassing(items[index] ?? null)}
                onResult={(index) => {
                  setSpinning(false);
                  setResult(items[index]);
                  setBurst((n) => n + 1);
                  vibrate([60, 60, 140]);
                }}
                onTick={(speed) => {
                  if (sound) click(speed);
                  if (speed < 6) vibrate(6);
                }}
                onFail={() => setSolid(false)}
              />
            </Suspense>
          </div>
          {/* Sonuç çarkın hemen altındaki şeritte yazar: çarkı örtmez, yeri hep ayrılıdır, kaydırmak gerekmez */}
          <p className={`tk-wheel-call${result ? ' is-won' : ''}`} role="status" key={result ? `won-${burst}` : 'spin'}>
            {result || (spinning ? passing || '…' : 'Çevir ya da çarkı parmağınla fırlat')}
          </p>
          </>
        ) : (
        <div className="tk-wheel">
          <span className="tk-wheel-pin" aria-hidden />
          <svg viewBox="0 0 400 400" role="img" aria-label={`${items.length} seçenekli çark`}>
            <circle cx="200" cy="200" r="199" fill="#cdb98f" />
            <g
              className="tk-wheel-disc"
              style={{ transform: `rotate(${angle}deg)`, transition: spinning ? `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.75, 0.1, 1)` : 'none' }}
            >
              {items.length < 2 ? <circle cx="200" cy="200" r="192" fill={items.length ? COLORS[0] : '#3a3129'} /> : null}
              {items.map((item, i) => {
                const fill = colorOf(i, items.length);
                return (
                  <g key={`${item}-${i}`}>
                    {items.length > 1 ? <path d={slicePath(i * slice, (i + 1) * slice)} fill={fill} stroke="#1a1410" strokeWidth="2" /> : null}
                    <text
                      x="380"
                      y="200"
                      textAnchor="end"
                      dominantBaseline="central"
                      fontSize={size}
                      fontWeight="800"
                      fill={fill === COLORS[1] || fill === COLORS[3] ? '#231c13' : '#fff'}
                      transform={`rotate(${i * slice + slice / 2 - 90} 200 200)`}
                    >
                      {item.length > room ? `${item.slice(0, room - 1)}…` : item}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
          <button type="button" className="tk-wheel-hub" onClick={spin} disabled={spinning || items.length < 2}>
            {spinning ? '…' : 'Çevir'}
          </button>
        </div>
        )}
        {solid ? (
          items.length < 2 ? <p className="tk-note tk-note--center" role="status">En az iki seçenek ekle</p> : null
        ) : (
        <div className="tk-tile tk-result-tile" style={{ justifySelf: 'center', minHeight: '6.5rem', padding: '1rem' }} role="status">
          <strong style={{ fontSize: 'clamp(1.4rem, 6vw, 2rem)' }}>{spinning ? 'Dönüyor…' : result || (items.length < 2 ? 'En az iki seçenek ekle' : 'Çarkı çevir')}</strong>
        </div>
        )}
        {solid ? (
          <div className="tk-row tk-row--center">
            <button type="button" className="tk-btn tk-btn--main tk-btn--big tk-grow" onClick={spin} disabled={spinning || items.length < 2}>
              Çarkı çevir
            </button>
            <button type="button" className="tk-iconbtn" onClick={() => setSound(!sound)} aria-pressed={sound} aria-label={sound ? 'Tıkırtı sesini kapat' : 'Tıkırtı sesini aç'}>
              {sound ? <Volume2 size={20} aria-hidden /> : <VolumeX size={20} aria-hidden />}
            </button>
          </div>
        ) : null}
      </div>

      <div className="tk-stack">
        <div>
          <span className="tk-label">Hazır çarklar</span>
          <div className="tk-chips">
            {PRESETS.map((preset) => (
              <button key={preset.label} type="button" className="tk-chip" onClick={() => change(preset.items)} disabled={spinning}>
                {preset.label}
              </button>
            ))}
          </div>
        </div>
        <ListEditor items={items} onChange={change} label="Çarktakiler" placeholder="Seçenek yaz" max={24} />
        {items.length ? (
          <button type="button" className="tk-btn tk-btn--quiet" onClick={() => change([])} disabled={spinning}>
            Çarkı boşalt
          </button>
        ) : null}
      </div>
    </div>
  );
}
