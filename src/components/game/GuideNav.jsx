import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { goGuide, warmGuide } from '../../lib/guideTransition';

/**
 * Oyunun menüsü: solda konu sekmeleri, sağda türler. Oyun sayfasında da alt sayfalarda da aynı
 * yerde durur ve kaydırınca üstte kalır. nav: content/gameGuides.js → guideNav()
 */
export default function GuideNav({ nav }) {
  const navigate = useNavigate();
  const scroller = useRef(null);
  const [pressed, setPressed] = useState(null);
  const all = nav ? [...nav.items, ...nav.related] : [];
  const current = all.find((item) => item.current)?.to;
  // Basılan sekme, sayfa hazırlanırken beklemeden seçili görünür
  const active = pressed && pressed.from === current ? pressed.to : current;

  useEffect(() => {
    const box = scroller.current;
    const tab = box?.querySelector('.is-active');
    if (tab) box.scrollLeft = tab.offsetLeft - (box.clientWidth - tab.offsetWidth) / 2;
  }, [active]);

  // Sayfa açılıp durulduktan sonra menüdeki diğer sayfalar hazırlanır; basınca beklenmez
  const paths = all.map((item) => item.to).join('|');
  useEffect(() => {
    if (!paths || navigator.connection?.saveData) return undefined;
    const timer = setTimeout(() => paths.split('|').forEach(warmGuide), 1500);
    return () => clearTimeout(timer);
  }, [paths]);

  if (!nav) return null;

  const handleClick = (event, to) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (to === active) return;
    setPressed({ from: current, to });
    goGuide(navigate, to);
  };

  const tab = (item) => {
    const isActive = item.to === active;
    return (
      <li key={item.to}>
        <Link
          to={item.to}
          className={`gd-bar-tab${isActive ? ' is-active' : ''}`}
          aria-current={item.current ? 'page' : undefined}
          onClick={(event) => handleClick(event, item.to)}
          onPointerEnter={() => warmGuide(item.to)}
          onTouchStart={() => warmGuide(item.to)}
          onFocus={() => warmGuide(item.to)}
        >
          {item.label}
          {isActive && <i className="gd-bar-line" aria-hidden="true" />}
        </Link>
      </li>
    );
  };

  return (
    <>
      <div className="gd-bar-anchor" aria-hidden="true" />
      <nav className="gd-bar" aria-label={`${nav.name} sayfaları`}>
        <div className="gd-bar-scroll" ref={scroller}>
          <strong className="gd-bar-name">{nav.name}</strong>
          <ul>{nav.items.map(tab)}</ul>
          {nav.related.length > 0 && (
            <div className="gd-bar-related">
              <span>{nav.relatedLabel}</span>
              <ul>{nav.related.map(tab)}</ul>
            </div>
          )}
        </div>
      </nav>
    </>
  );
}
