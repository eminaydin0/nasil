import { Link } from 'react-router-dom';

/** Oyunun mini menüsü: kurallar, alt sayfalar ve oyunun türleri. nav: content/gameGuides.js → guideNav() */
export default function GuideNav({ nav }) {
  if (!nav) return null;
  const chip = (item) => (
    <li key={item.to}>
      {item.current ? (
        <span className="gd-guide-chip is-active" aria-current="page">{item.label}</span>
      ) : (
        <Link to={item.to} className="gd-guide-chip">{item.label}</Link>
      )}
    </li>
  );
  return (
    <nav className="gd-guide-nav" aria-label={`${nav.name} sayfaları`}>
      <ul>{[...nav.items, ...nav.related].map(chip)}</ul>
    </nav>
  );
}
