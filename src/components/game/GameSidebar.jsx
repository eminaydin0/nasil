import { Link } from 'react-router-dom';
import GameLink from '../common/GameLink';
import { ChevronRight, GitCompareArrows, ArrowLeftRight } from 'lucide-react';
import { buildComparisonPath } from '../../constants/seo';
import { isSameFamily } from '../../constants/comparisonFamilies';
import { coverSrc } from '../../lib/coverImage';
import GameRecommendations from '../../components/home/GameRecommendations';

function pickComparisonCandidates(currentGame, allGames, max = 3) {
  if (!currentGame || !Array.isArray(allGames)) return [];
  const others = allGames.filter((g) => g && g.id !== currentGame.id && g.slug);
  if (others.length === 0) return [];
  return others.filter((g) => isSameFamily(currentGame, g)).slice(0, max);
}

function NeighbourRow({ game, eyebrow, direction }) {
  return (
    <li>
      <GameLink game={game} className="gd-row">
        <img
          src={coverSrc(game, 112)}
          alt=""
          className="gd-row-thumb"
          loading="lazy"
          decoding="async"
          width="48"
          height="48"
        />
        <span className="gd-row-body">
          <span className="gd-row-eyebrow">{eyebrow}</span>
          <span className="gd-row-title">{game.name}</span>
        </span>
        <ChevronRight
          size={16}
          className={`gd-row-chev${direction === 'prev' ? ' gd-row-chev--prev' : ''}`}
          aria-hidden="true"
        />
      </GameLink>
    </li>
  );
}

export default function GameSidebar({ game, games }) {
  if (!Array.isArray(games) || games.length === 0) return null;

  const currentIndex = games.findIndex((g) => g.id === game.id);
  const safeIndex = currentIndex >= 0 ? currentIndex : 0;
  const nextGame = games[(safeIndex + 1) % games.length];
  const prevGame = games[(safeIndex - 1 + games.length) % games.length];
  const compareCandidates = pickComparisonCandidates(game, games);

  return (
    <>
      <GameRecommendations currentGame={game} allGames={games} />

      {compareCandidates.length > 0 && (
        <section className="gd-card gd-aside-card" aria-labelledby="gd-compare-title">
          <div className="gd-aside-head">
            <GitCompareArrows size={16} aria-hidden="true" />
            <h3 id="gd-compare-title">Karşılaştır</h3>
          </div>
          <p className="gd-aside-sub">{game.name} ile benzer oyunların farklarını yan yana incele.</p>
          <ul className="gd-aside-list gd-aside-list--compare">
            {compareCandidates.map((other) => (
              <li key={other.id}>
                <Link to={buildComparisonPath(game.slug, other.slug)} className="gd-row gd-row--compare">
                  <span className="gd-row-title">
                    <span className="gd-row-muted">{game.name} vs</span> {other.name}
                  </span>
                  <ChevronRight size={16} className="gd-row-chev" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {prevGame && nextGame && prevGame.id !== game.id && (
        <nav className="gd-card gd-aside-card" aria-label="Diğer oyunlar">
          <div className="gd-aside-head">
            <ArrowLeftRight size={16} aria-hidden="true" />
            <h3>Diğer oyunlar</h3>
          </div>
          <ul className="gd-aside-list">
            <NeighbourRow game={prevGame} eyebrow="Önceki" direction="prev" />
            <NeighbourRow game={nextGame} eyebrow="Sonraki" direction="next" />
          </ul>
        </nav>
      )}
    </>
  );
}
