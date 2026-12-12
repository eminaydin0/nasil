import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { coverSrc } from '../../lib/coverImage';

function getSimilarGames(currentGame, allGames, max = 3) {
  const picked = [];
  const push = (list) => {
    for (const g of list) {
      if (picked.length >= max) break;
      if (g.id !== currentGame.id && !picked.some((p) => p.id === g.id)) picked.push(g);
    }
  };
  push(allGames.filter((g) => g.category === currentGame.category));
  push(allGames.filter((g) => g.difficulty === currentGame.difficulty));
  push(allGames.filter((g) => g.players === currentGame.players));
  push(allGames);
  return picked;
}

function GameRecommendations({ currentGame, allGames }) {
  const similarGames = getSimilarGames(currentGame, allGames || []);
  if (similarGames.length === 0) return null;

  return (
    <section className="gd-card gd-aside-card" aria-labelledby="gd-recs-title">
      <div className="gd-aside-head">
        <Sparkles size={16} aria-hidden="true" />
        <h3 id="gd-recs-title">Bunu beğendiyseniz</h3>
      </div>
      <p className="gd-aside-sub">Sizin için seçtiğimiz benzer oyunlar.</p>
      <ul className="gd-aside-list">
        {similarGames.map((game) => (
          <li key={game.id}>
            <Link to={`/oyun/${game.slug}`} className="gd-row">
              <img
                src={coverSrc(game, 112)}
                alt=""
                width="56"
                height="56"
                loading="lazy"
                decoding="async"
                className="gd-row-thumb gd-row-thumb--lg"
              />
              <span className="gd-row-body">
                <span className="gd-row-title">{game.name}</span>
                {game.shortDescription && <span className="gd-row-desc">{game.shortDescription}</span>}
                <span className="gd-row-meta">
                  <span className="gd-chip">{game.category}</span>
                  {game.difficulty && <span>{game.difficulty}</span>}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default GameRecommendations;
