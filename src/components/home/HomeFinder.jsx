import { useMemo, useState } from 'react';
import { ArrowUpRight, Minus, Plus, RefreshCw, Users } from 'lucide-react';
import { CARD_FALLBACK_IMAGE, handleImageFallback } from '../../constants/media';
import { isPublishableGame } from '../../constants/sitemapRoutes';
import { coverSrc } from '../../lib/coverImage';
import { KITS, MAX_PEOPLE, findGames } from '../../lib/gameFinder';
import { shuffle } from '../../lib/shuffle';
import { trackEvent } from '../../utils/analytics';
import GameLink from '../common/GameLink';
import './HomeFinder.css';

const HAND = 3;

/**
 * "Ne oynasak?": kaç kişi olduğunuzu ve elinizde ne olduğunu seçin, site uyan oyunlardan üç kart dağıtsın.
 * Kartlar kapalı gelir ve sırayla açılır; "Yeniden dağıt" uyan diğer oyunları getirir.
 */
export default function HomeFinder({ games }) {
  const [people, setPeople] = useState(4);
  const [kit, setKit] = useState(null);
  const [deal, setDeal] = useState(null); // { id, cards, total }
  const pool = useMemo(() => findGames(games.filter(isPublishableGame), { people, kit }), [games, people, kit]);
  const stale = deal && (deal.people !== people || deal.kit !== kit);

  const dealCards = () => {
    // Az önce gösterilenler en sona: art arda aynı kartlar gelmesin
    const seen = new Set(stale ? [] : deal?.cards.map((g) => g.slug));
    const mixed = shuffle(pool);
    const cards = [...mixed.filter((g) => !seen.has(g.slug)), ...mixed.filter((g) => seen.has(g.slug))].slice(0, HAND);
    trackEvent('finder_deal', kit || 'hepsi', String(people), pool.length);
    setDeal({ id: (deal?.id || 0) + 1, cards, total: pool.length, people, kit });
  };
  const step = (by) => setPeople((n) => Math.min(MAX_PEOPLE, Math.max(1, n + by)));

  return (
    <section className="home-block hf" aria-labelledby="home-finder-title">
      <div className="hf-panel">
        <div className="hf-ask">
          <p className="home-kicker">Karar veremeyenlere</p>
          <h2 id="home-finder-title">Bu akşam ne oynasak?</h2>

          <div className="hf-row">
            <span className="hf-label" id="hf-people">
              <Users size={16} aria-hidden />
              Kaç kişisiniz?
            </span>
            <div className="hf-stepper" role="group" aria-labelledby="hf-people">
              <button type="button" onClick={() => step(-1)} disabled={people <= 1} aria-label="Bir kişi azalt">
                <Minus size={18} aria-hidden />
              </button>
              <output aria-live="polite">
                {people}
                {people >= MAX_PEOPLE ? '+' : ''}
              </output>
              <button type="button" onClick={() => step(1)} disabled={people >= MAX_PEOPLE} aria-label="Bir kişi artır">
                <Plus size={18} aria-hidden />
              </button>
            </div>
          </div>

          <fieldset className="hf-kits">
            <legend className="hf-label">Elinizde ne var?</legend>
            <div>
              {[{ id: null, label: 'Fark etmez' }, ...KITS].map((option) => (
                <label key={option.id || 'hepsi'}>
                  <input type="radio" name="hf-kit" checked={kit === option.id} onChange={() => setKit(option.id)} />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <button type="button" className="hf-deal" onClick={dealCards} disabled={!pool.length}>
            {deal && !stale ? <RefreshCw size={18} aria-hidden /> : null}
            {deal && !stale ? 'Yeniden dağıt' : 'Kartları dağıt'}
          </button>
          <p className="hf-count" role="status">
            {pool.length ? `${pool.length} oyun uyuyor` : 'Bu seçime uyan oyun yok; kişi sayısını ya da malzemeyi değiştir.'}
          </p>
        </div>

        <div className={`hf-table${stale ? ' is-stale' : ''}`} aria-live="polite">
          {(deal?.cards.length ? deal.cards : Array.from({ length: HAND }, () => null)).map((game, i) =>
            game ? (
              <GameLink key={`${deal.id}-${game.slug}`} game={game} className="hf-card" style={{ '--i': i }} onClick={() => trackEvent('finder_pick', game.slug)}>
                <span className="hf-card-inner">
                  <span className="hf-face hf-face--back" aria-hidden />
                  <span className="hf-face hf-face--front">
                    <img src={coverSrc(game, 480) || CARD_FALLBACK_IMAGE} alt="" loading="lazy" decoding="async" onError={handleImageFallback} />
                    <span className="hf-card-copy">
                      <small>{game.category}</small>
                      <strong>{game.name}</strong>
                      <span>
                        {[game.players, game.difficulty].filter(Boolean).join(' · ')}
                        <ArrowUpRight size={16} aria-hidden />
                      </span>
                    </span>
                  </span>
                </span>
              </GameLink>
            ) : (
              <span key={i} className="hf-card hf-card--idle" style={{ '--i': i }} aria-hidden>
                <span className="hf-card-inner">
                  <span className="hf-face hf-face--back" />
                </span>
              </span>
            )
          )}
        </div>
      </div>
    </section>
  );
}
