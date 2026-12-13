import { useEffect, useMemo, useRef, useState } from 'react';
import { PartyPopper, Snowflake } from 'lucide-react';

const SNOW_KEY = 'kuraline:snow-off';

// Yönelme eki: 2027'ye, 2028'e, 2029'a, 2030'a …
const ONES_SUFFIX = ['', 'e', 'ye', 'e', 'e', 'e', 'ya', 'ye', 'e', 'a'];
const TENS_SUFFIX = ['', 'a', 'ye', 'a', 'a', 'ye', 'a', 'e', 'e', 'a'];

function toYear(year) {
  const ones = year % 10;
  const tens = Math.floor(year / 10) % 10;
  const suffix = ones ? ONES_SUFFIX[ones] : tens ? TENS_SUFFIX[tens] : 'e';
  return `${year}’${suffix}`;
}

// Yılbaşına 5 gün kala (27 Aralık 00:00) başlar
const START_DAY = 27;

/** 27 Aralık – 6 Ocak arası yılbaşı dönemi; dışında hiçbir şey çizilmez. */
function newYearSeason(now = new Date()) {
  const month = now.getMonth();
  if (month === 11 && now.getDate() >= START_DAY) return { year: now.getFullYear() + 1, arrived: false };
  if (month === 0 && now.getDate() <= 6) return { year: now.getFullYear(), arrived: true };
  return null;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Tüm ekrana hafif kar: tıklamayı engellemez, sekme gizliyken durur. */
function Snowfall() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let frame = 0;
    let last = performance.now();
    let flakes = [];

    const makeFlake = (anywhere) => ({
      x: Math.random() * width,
      y: anywhere ? Math.random() * height : -10,
      r: 0.8 + Math.random() * 2.2,
      speed: 18 + Math.random() * 42,
      sway: 6 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.5,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.round(Math.min(90, Math.max(30, width / 16)));
      while (flakes.length < target) flakes.push(makeFlake(true));
      flakes.length = target;
    };

    const tick = (time) => {
      const dt = Math.min(0.05, (time - last) / 1000);
      last = time;
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.phase += dt * 0.8;
        const x = f.x + Math.sin(f.phase) * f.sway;
        if (f.y - f.r > height) Object.assign(f, makeFlake(false));
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
      frame = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    resize();
    frame = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="home-snow" aria-hidden />;
}

function useNow(active) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return undefined;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

/** Ana sayfa yılbaşı: ince geri sayım şeridi + kar yağışı (kapatılabilir). Dönem dışında görünmez. */
function HomeNewYear() {
  const season = useMemo(() => newYearSeason(), []);
  const now = useNow(Boolean(season) && !season?.arrived);
  const [snowOn, setSnowOn] = useState(() => {
    try {
      return window.localStorage.getItem(SNOW_KEY) !== '1' && !prefersReducedMotion();
    } catch {
      return !prefersReducedMotion();
    }
  });

  if (!season) return null;

  const toggleSnow = () => {
    setSnowOn((on) => {
      try {
        if (on) window.localStorage.setItem(SNOW_KEY, '1');
        else window.localStorage.removeItem(SNOW_KEY);
      } catch {
        /* depolama kapalı */
      }
      return !on;
    });
  };

  const target = new Date(season.year, 0, 1);
  const arrived = season.arrived || now >= target;
  const ms = Math.max(0, target - now);
  const parts = [
    { value: Math.floor(ms / 86400000), unit: 'gün' },
    { value: Math.floor(ms / 3600000) % 24, unit: 'sa' },
    { value: Math.floor(ms / 60000) % 60, unit: 'dk' },
    { value: Math.floor(ms / 1000) % 60, unit: 'sn' },
  ];

  return (
    <>
      {snowOn && <Snowfall />}
      <div className="home-ny">
        <div className="container mx-auto px-3 sm:px-4">
          <div className="home-ny-strip">
            {arrived ? (
              <p className="home-ny-text">
                <PartyPopper size={15} aria-hidden />
                <span>
                  Mutlu yıllar! <b>{toYear(season.year)}</b> hoş geldin
                </span>
              </p>
            ) : (
              <p
                className="home-ny-text"
                role="timer"
                aria-label={`${toYear(season.year)} ${parts[0].value} gün ${parts[1].value} saat kaldı`}
              >
                <span className="home-ny-label">
                  <b>{toYear(season.year)}</b> kalan
                </span>
                <span className="home-ny-count" aria-hidden>
                  {parts.map((part, i) => (
                    <span key={part.unit} className="home-ny-cell">
                      <b>{i === 0 ? part.value : String(part.value).padStart(2, '0')}</b>
                      <small>{part.unit}</small>
                    </span>
                  ))}
                </span>
              </p>
            )}
            <button
              type="button"
              className={`home-ny-snow-toggle${snowOn ? ' is-on' : ''}`}
              onClick={toggleSnow}
              aria-pressed={snowOn}
              aria-label={snowOn ? 'Kar yağışını kapat' : 'Kar yağışını aç'}
              title={snowOn ? 'Karı kapat' : 'Karı aç'}
            >
              <Snowflake size={15} aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export default HomeNewYear;
