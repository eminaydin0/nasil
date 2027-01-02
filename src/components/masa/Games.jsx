import { GAMES, sizeText } from '../../lib/masa';
import { CardFace } from '../dost-kazigi/PlayingCard';
import css from './Masa.module.css';

const card = (id) => ({ id, suit: id[0], rank: Number(id.slice(1)) });
const FANS = { batak: ['H1', 'S2', 'D13'], pisti: ['S7', 'H7', 'D11'], 'dost-kazigi': ['C3', 'H12', 'S13'] };
const PHOTOS = { satranc: '/media/satranc-masa.webp', tombala: '/media/tools/tombala-sm.webp' };

function Art({ id }) {
  if (FANS[id])
    return (
      <span className={css.fan}>
        {FANS[id].map((c) => (
          <CardFace key={c} card={card(c)} hidden plain />
        ))}
      </span>
    );
  if (PHOTOS[id]) return <img src={PHOTOS[id]} alt="" className={css[`photo_${id}`]} decoding="async" />;
  return (
    <span className={css.letters}>
      {['İ', 'Ş', 'H'].map((c) => (
        <i key={c}>{c}</i>
      ))}
    </span>
  );
}

/** Masadaki oyunlar. Masayı kuran açar; diğerlerinin dokunuşu istek olur ve kimin istediği kartta yazar. */
export default function Games({ masa, people, host, me, onPick }) {
  const wishers = (id) => Object.entries(masa.wishes).filter(([who, game]) => game === id && people[who]).map(([who]) => (who === me ? 'Sen' : people[who].name));
  return (
    <ul className={css.games}>
      {GAMES.map((game) => {
        const open = masa.game === game.id;
        const names = wishers(game.id);
        const extra = masa.people.length - game.max;
        return (
          <li key={game.id}>
            <button type="button" className={css.game} aria-pressed={host ? open : masa.wishes[me] === game.id} onClick={() => onPick(game.id)}>
              <span className={css.art} aria-hidden>
                <Art id={game.id} />
              </span>
              <strong>{game.name}</strong>
              <small className={names.length ? css.wanted : ''}>{open ? 'Şu an açık' : names.length ? `${names.join(', ')} ${names.length === 1 && names[0] === 'Sen' ? 'istiyorsun' : 'istiyor'}` : extra > 0 ? `${sizeText(game)}, ${extra} bekler` : sizeText(game)}</small>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
