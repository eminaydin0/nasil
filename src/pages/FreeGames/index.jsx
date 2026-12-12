import { Link } from 'react-router-dom';
import { Gift, RefreshCw, ChevronDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import SEO from '../../components/common/SEO';
import Breadcrumb from '../../components/common/Breadcrumb';
import FreeGameTile from '../../components/freeGames/FreeGameTile';
import { useFreeGames } from '../../hooks/useFreeGames';

import { PAGE_SEO } from '../../constants/seo';
import { giveawayEndSortKey } from '../../lib/gamerPower';

function FreeGamesPage() {
  const { games, loading, error, refetch } = useFreeGames();
  const [platform, setPlatform] = useState('');
  const [sortBy, setSortBy] = useState('ending');

  // Platform sekmeleri listede gerçekten olanlardan üretilir
  const platformTabs = useMemo(() => {
    const counts = new Map();
    games.forEach((g) => {
      String(g.platform || 'PC')
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean)
        .forEach((p) => counts.set(p, (counts.get(p) || 0) + 1));
    });
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name]) => name);
  }, [games]);

  const visible = useMemo(() => {
    const list = platform
      ? games.filter((g) => String(g.platform || 'PC').split(',').map((p) => p.trim()).includes(platform))
      : [...games];
    const endTime = (g) => giveawayEndSortKey(g.endDate);
    const worth = (g) => parseFloat(String(g.worth || '').replace(/[^0-9.]/g, '')) || 0;
    if (sortBy === 'ending') list.sort((a, b) => endTime(a) - endTime(b));
    if (sortBy === 'worth') list.sort((a, b) => worth(b) - worth(a));
    return list;
  }, [games, platform, sortBy]);

  const breadcrumbs = [{ name: 'Bedava Oyunlar', url: null }];

  return (
    <div className="dl-page">
      <SEO
        title={PAGE_SEO.freeGames.title}
        description={PAGE_SEO.freeGames.description}
        keywords={PAGE_SEO.freeGames.keywords}
        url="/ucretsiz-oyunlar"
        breadcrumbs={breadcrumbs}
      />

      <div className="dl-shell">
        <Breadcrumb items={breadcrumbs} className="dl-crumb" />

        <header className="dl-head">
          <span className="dl-head-icon" aria-hidden="true">
            <Gift size={18} />
          </span>
          <div className="min-w-0">
            <h1 className="dl-title">Bedava Oyunlar</h1>
            <p className="dl-sub">
              {loading
                ? 'Kampanyalar yükleniyor…'
                : `${games.length} aktif kampanya · Steam, Epic, GOG ve daha fazlası`}
            </p>
          </div>
        </header>

        {!loading && !error && games.length > 0 && (
          <div className="dl-toolbar">
            <div className="dl-stores" role="group" aria-label="Platform">
              <button
                type="button"
                onClick={() => setPlatform('')}
                aria-pressed={platform === ''}
                className={`dl-store${platform === '' ? ' is-active' : ''}`}
              >
                Tümü
              </button>
              {platformTabs.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setPlatform(name)}
                  aria-pressed={platform === name}
                  className={`dl-store${platform === name ? ' is-active' : ''}`}
                >
                  {name}
                </button>
              ))}
            </div>

            <label className="dl-sort">
              <span className="sr-only">Sıralama</span>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="ending">Yakında bitenler</option>
                <option value="worth">En değerli</option>
                <option value="newest">En yeni</option>
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
          </div>
        )}

        {loading ? (
          <div className="dl-grid" aria-busy="true">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="dl-card dl-card--skeleton">
                <div className="dl-card-media fg-media" />
                <div className="dl-card-body">
                  <span className="dl-sk dl-sk--xs" />
                  <span className="dl-sk" />
                  <span className="dl-sk dl-sk--md" />
                  <span className="dl-sk dl-sk--price" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="dl-state">
            <p className="dl-state-title">Liste yüklenemedi</p>
            <p className="dl-state-text">{error}</p>
            <button type="button" onClick={refetch} className="dl-btn dl-btn--primary">
              <RefreshCw size={15} aria-hidden="true" />
              Tekrar dene
            </button>
          </div>
        ) : games.length === 0 ? (
          <div className="dl-state">
            <span className="dl-head-icon" aria-hidden="true">
              <Gift size={18} />
            </span>
            <p className="dl-state-title">Şu an aktif ücretsiz kampanya yok</p>
            <p className="dl-state-text">Yeni kampanyalar eklendikçe burada görünecek.</p>
            <Link to="/" className="dl-btn">
              Ana sayfaya dön
            </Link>
          </div>
        ) : (
          <div className="dl-grid">
            {visible.map((game) => (
              <FreeGameTile key={game.id} game={game} />
            ))}
          </div>
        )}

        <p className="dl-source">
          Kaynak:{' '}
          <a href="https://www.gamerpower.com" target="_blank" rel="noopener noreferrer">
            GamerPower
          </a>
          . Kampanya süreleri mağazaya göre değişebilir. İndirimli oyunlar için{' '}
          <Link to="/indirimler">Oyun İndirimleri</Link> sayfasına bakın.
        </p>
      </div>
    </div>
  );
}

export default FreeGamesPage;
