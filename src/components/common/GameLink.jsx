import { Link, useNavigate } from 'react-router-dom';
import { flyToGame, warmGame } from '../../lib/cinema';

/**
 * Oyun sayfasına giden bağlantı. Üstüne gelince sayfayı önden hazırlar,
 * basınca içindeki kapak görselini oyun sayfasına taşıyarak geçer.
 */
function GameLink({ game, onClick, children, ...rest }) {
  const navigate = useNavigate();
  const warm = () => warmGame(game);

  const handleClick = (event) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    flyToGame(navigate, game, event.currentTarget.querySelector('img'));
  };

  return (
    <Link
      to={`/oyun/${game.slug}`}
      onClick={handleClick}
      onPointerEnter={warm}
      onTouchStart={warm}
      onFocus={warm}
      {...rest}
    >
      {children}
    </Link>
  );
}

export default GameLink;
