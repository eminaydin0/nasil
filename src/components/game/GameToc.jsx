import { useEffect, useState } from 'react';
import { ListTree } from 'lucide-react';

const TOC_LABELS = {
  'hizli-bilgi': 'Hızlı bilgi',
  nedir: 'Nedir?',
  'nasil-oynanir': 'Nasıl oynanır?',
  ipuclari: 'İpuçları',
  sistem: 'Sistem gereksinimleri',
  'kart-siralamasi': 'Kart sıralaması',
  'batak-turleri': 'Batak türleri',
  'puan-ozeti': 'Puan tablosu',
  'tas-sayilari': 'Taş sayıları',
  'ceza-ozeti': 'Ceza tablosu',
  'okey-turleri': 'Okey türleri',
  'oyunun-yapisi': 'Kaç el oynanır?',
  'dizilis-ozeti': 'Diziliş',
  mars: 'Mars',
  'vur-kac': 'Vur kaç',
  'sik-sorulan-sorular': 'Sık sorulanlar',
};

const ACTIVE_OFFSET = 128;

function useActiveSection(key) {
  const [active, setActive] = useState(null);

  useEffect(() => {
    const ids = key ? key.split('|') : [];
    if (ids.length === 0) return undefined;

    let frame = 0;
    const update = () => {
      frame = 0;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top - ACTIVE_OFFSET <= 0) current = id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [key]);

  return active;
}

/**
 * İçindekiler — `inline` mobilde yatay çip şeridi, `rail` masaüstü sağ kolonda liste.
 */
export default function GameToc({ sections = [], variant = 'rail' }) {
  const key = sections.map((s) => s.id).join('|');
  const active = useActiveSection(key);

  if (sections.length < 2) return null;
  const items = sections.map((s) => ({ ...s, label: TOC_LABELS[s.id] || s.name }));

  if (variant === 'inline') {
    return (
      <nav aria-label="İçindekiler" className="gd-toc-inline lg:hidden">
        <ol>
          {items.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className={`gd-toc-chip${active === s.id ? ' is-active' : ''}`}>
                {s.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    );
  }

  return (
    <nav aria-label="İçindekiler" className="gd-card gd-aside-card gd-toc">
      <div className="gd-aside-head">
        <ListTree size={16} aria-hidden="true" />
        <h3>İçindekiler</h3>
      </div>
      <ol className="gd-toc-list">
        {items.map((s, index) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              className={`gd-toc-link${active === s.id ? ' is-active' : ''}`}
              aria-current={active === s.id ? 'true' : undefined}
            >
              <span className="gd-toc-idx">{String(index + 1).padStart(2, '0')}</span>
              <span className="truncate">{s.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
