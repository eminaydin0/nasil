import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, CornerDownLeft, Gamepad2, LayoutGrid, Newspaper, Play, Search, Shuffle, Tag, Wrench, X } from 'lucide-react';
import { CATEGORIES } from '../../constants/categories';
import { SITE_TOOLS, toolPhoto } from '../../constants/tools';
import { useGames } from '../../hooks/useGames';
import { coverSrc } from '../../lib/coverImage';
import { searchItems } from '../../lib/siteSearch';
import { supabase } from '../../lib/supabase';
import { categoryPath } from '../../utils/categorySlug';
import { trackEvent } from '../../utils/analytics';
import { isPublishableGame } from '../../constants/sitemapRoutes';
import { readStored, writeStored } from '../tools/ui/storage';
import './CommandPalette.css';

const RECENT_KEY = 'kuraline_son_bakilan_v1';
const PLAYABLE = [
  { id: 'masa-kur', title: 'Masa kur', note: 'Arkadaşlarını bir kez çağır, oyunu masada değiştir', to: '/masa', extra: 'arkadaşlarla online oda grup sesli batak pişti isim şehir tombala' },
  { id: 'oyna-satranc', title: 'Satranç oyna', note: '3D tahtada bilgisayara karşı ya da online', to: '/oyun/satranc/oyna', extra: 'online satranç 3d oyna santranç şah mat' },
  { id: 'oyna-pisti', title: 'Pişti oyna', note: 'Bilgisayara karşı ya da arkadaşınla online', to: '/oyun/pisti/oyna', extra: 'online kart oyunu oyna pişti' },
  { id: 'oyna-batak', title: 'Batak oyna', note: 'İhaleli, eşli, koz maça ya da gömmeli', to: '/oyun/batak/oyna', extra: 'online kart oyunu oyna batak ihaleli eşli koz maça gömmeli' },
  { id: 'oyna-dost', title: 'Dost Kazığı oyna', note: 'Botlarla ya da arkadaşlarınla, 2-4 kişi', to: '/oyun/dost-kazigi/oyna', extra: 'online kart oyunu oyna' },
];
const PAGES = [
  { id: 'sayfa-oyunlar', title: 'Tüm oyunlar', note: 'Bütün oyun rehberleri', to: '/oyunlar' },
  { id: 'sayfa-araclar', title: 'Araçlar', note: 'Yazboz, kura, çark, tombala', to: '/araclar' },
  { id: 'sayfa-haberler', title: 'Haberler', note: 'Oyun dünyasından', to: '/haberler' },
  { id: 'sayfa-bedava', title: 'Bedava oyunlar', note: 'Steam, Epic, GOG kampanyaları', to: '/ucretsiz-oyunlar', extra: 'ücretsiz' },
  { id: 'sayfa-indirim', title: 'Oyun indirimleri', note: 'Mağazalardaki güncel indirimler', to: '/indirimler', extra: 'kampanya fiyat' },
];
const ICONS = { game: Gamepad2, tool: Wrench, play: Play, news: Newspaper, category: Tag, page: LayoutGrid, action: Shuffle };
const GROUPS = [
  ['play', 'Hemen oyna'],
  ['game', 'Oyun rehberleri'],
  ['tool', 'Araçlar'],
  ['category', 'Kategoriler'],
  ['news', 'Haberler'],
  ['page', 'Sayfalar'],
];

const pickRandom = (list) => list[Math.floor(Math.random() * list.length)];

let newsCache = null;
async function loadNews() {
  if (newsCache) return newsCache;
  const { data } = await supabase.from('news_posts').select('slug,title,category,cover_image,published_at').eq('is_published', true).order('published_at', { ascending: false }).limit(80);
  newsCache = (data || []).map((post) => ({ id: `haber-${post.slug}`, kind: 'news', title: post.title, note: post.category || 'Haber', to: `/haberler/${post.slug}`, image: post.cover_image, extra: post.category }));
  return newsCache;
}

/**
 * Her şeyi ara: oyun rehberleri, araçlar, oynanabilir oyunlar, kategoriler, haberler ve sayfalar tek kutuda.
 * ↑ ↓ ile gezilir, Enter açar, Esc kapatır. Boşken son bakılanlar ve kısa yollar görünür.
 */
export default function CommandPalette({ onClose }) {
  const navigate = useNavigate();
  const { games } = useGames();
  const [query, setQuery] = useState('');
  const [news, setNews] = useState(newsCache || []);
  const [cursor, setCursor] = useState(0);
  const input = useRef(null);
  const list = useRef(null);

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    input.current?.focus();
    trackEvent('search_open', 'palette');
    let live = true;
    loadNews().then((rows) => live && setNews(rows)).catch(() => {});
    return () => {
      live = false;
      document.body.style.overflow = before;
    };
  }, []);

  const index = useMemo(() => {
    const gameItems = games.filter(isPublishableGame).map((game) => ({ id: `oyun-${game.slug}`, kind: 'game', title: game.name, note: [game.category, game.players].filter(Boolean).join(' · '), to: `/oyun/${game.slug}`, image: coverSrc(game, 160), extra: `${game.category} ${game.shortDescription || ''} nasıl oynanır kuralı` }));
    return {
      play: PLAYABLE.map((item) => ({ ...item, kind: 'play', boost: 30 })),
      game: gameItems,
      tool: SITE_TOOLS.map((tool) => ({ id: `arac-${tool.id}`, kind: 'tool', title: tool.title, note: tool.job, to: tool.link, image: tool.photo ? toolPhoto(tool.photo) : null, extra: `${tool.description} araç` })),
      category: CATEGORIES.map((category) => ({ id: `kategori-${category.id}`, kind: 'category', title: category.name, note: `${games.filter((g) => g.category === category.name).length} oyun`, to: categoryPath(category.name), extra: category.description })),
      news,
      page: PAGES.map((page) => ({ ...page, kind: 'page' })),
    };
  }, [games, news]);

  const term = query.trim();
  const sections = useMemo(() => {
    if (term) {
      const limits = { play: 2, game: 6, tool: 4, category: 3, news: 4, page: 3 };
      return GROUPS.map(([kind, label]) => ({ label, items: searchItems(index[kind], term, limits[kind]) })).filter((section) => section.items.length);
    }
    const all = Object.values(index).flat();
    const recent = (readStored(RECENT_KEY, []) || []).map((id) => all.find((item) => item.id === id)).filter(Boolean).slice(0, 4);
    const lucky = index.game.length ? [{ id: 'rastgele', kind: 'action', title: 'Rastgele bir oyun aç', note: 'Bu akşam ne oynasak diyenlere', random: true }] : [];
    return [
      { label: 'Son baktıkların', items: recent, recent: true },
      { label: 'Hemen oyna', items: index.play },
      { label: 'Kısa yollar', items: [...lucky, ...index.tool.slice(0, 4), ...index.page.slice(0, 2)] },
    ].filter((section) => section.items.length);
  }, [index, term]);
  const flat = useMemo(() => sections.flatMap((section) => section.items), [sections]);
  const active = Math.min(cursor, Math.max(0, flat.length - 1));

  const open = (item) => {
    let target = item;
    if (item.random) target = pickRandom(index.game);
    else writeStored(RECENT_KEY, [item.id, ...(readStored(RECENT_KEY, []) || []).filter((id) => id !== item.id)].slice(0, 8));
    trackEvent('search_pick', item.kind, term || '(boş)');
    onClose();
    navigate(target.to);
  };
  const openAll = () => {
    trackEvent('search_all', 'palette', term);
    onClose();
    navigate(`/oyunlar?search=${encodeURIComponent(term)}`);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (flat.length) setCursor((active + (event.key === 'ArrowDown' ? 1 : flat.length - 1)) % flat.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (flat[active]) open(flat[active]);
      else if (term) openAll();
    }
  };

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, term]);

  return createPortal(
    <div className="cp" role="dialog" aria-modal="true" aria-label="Sitede ara" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="cp-box" onKeyDown={onKeyDown}>
        <div className="cp-field">
          <Search size={20} aria-hidden />
          <input
            ref={input}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCursor(0);
            }}
            placeholder="Oyun, araç ya da haber ara"
            aria-label="Oyun, araç ya da haber ara"
            role="combobox"
            aria-expanded="true"
            aria-controls="cp-list"
            aria-activedescendant={flat[active] ? `cp-${flat[active].id}` : undefined}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <button type="button" className="cp-close" onClick={onClose} aria-label="Aramayı kapat">
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className="cp-list" id="cp-list" role="listbox" ref={list}>
          {sections.map((section) => (
            <div key={section.label} role="group" aria-label={section.label}>
              <p className="cp-label">
                {section.recent ? <Clock size={13} aria-hidden /> : null}
                {section.label}
              </p>
              {section.items.map((item) => {
                const at = flat.indexOf(item);
                const Icon = ICONS[item.kind] || Gamepad2;
                return (
                  <button key={item.id} id={`cp-${item.id}`} type="button" role="option" aria-selected={at === active} className="cp-item" onClick={() => open(item)} onMouseMove={() => at !== active && setCursor(at)}>
                    <span className={`cp-thumb cp-thumb--${item.kind}`} aria-hidden>
                      {item.image ? <img src={item.image} alt="" loading="lazy" decoding="async" onError={(event) => event.currentTarget.remove()} /> : null}
                      <Icon size={18} />
                    </span>
                    <span className="cp-copy">
                      <strong>{item.title}</strong>
                      {item.note ? <small>{item.note}</small> : null}
                    </span>
                    <ArrowRight size={16} className="cp-go" aria-hidden />
                  </button>
                );
              })}
            </div>
          ))}
          {term && !flat.length ? (
            <div className="cp-empty">
              <p>
                <b>“{term}”</b> için bir şey bulamadım.
              </p>
              <button type="button" className="cp-all" onClick={openAll}>
                Tüm oyunlarda ara
                <ArrowRight size={16} aria-hidden />
              </button>
            </div>
          ) : null}
        </div>

        <div className="cp-foot" aria-hidden>
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> gez
          </span>
          <span>
            <kbd>
              <CornerDownLeft size={12} />
            </kbd>{' '}
            aç
          </span>
          <span>
            <kbd>esc</kbd> kapat
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}
