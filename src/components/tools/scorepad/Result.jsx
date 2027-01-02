import { useReducedMotion } from 'framer-motion';
import { MessageCircle } from 'lucide-react';
import room from '../../dost-kazigi/DostKazigi.module.css';
import { Crown, Rain } from '../../dost-kazigi/ScoreSheet';
import { displayName } from '../../../lib/scorepad';
import InstallButton from '../ui/InstallButton';
import { minus } from './format';
import css from './Yazboz.module.css';

/** Oyun bitti: Pişti'deki gibi adisyon; kazanan üstte, el el döküm altta. */
export default function Result({ pad, rank, leads, sums, unit, hands, install, onShare, onRematch, onFix, onContinue, onNew }) {
  const still = useReducedMotion();
  const winners = rank.filter((row) => leads.has(row.index));
  const won = (i) => pad.wins[i] + (leads.has(i) ? 1 : 0);
  const nos = pad.rounds.map((_, r) => pad.rounds.slice(0, r + 1).filter((x) => !x.pen).length);
  return (
    <div className={`${room.billWrap} ${css.result}`}>
      {still || winners.length !== 1 ? null : <Rain />}
      <section className={`${room.bill} ${css.bill}`} aria-label="Sonuç">
        <header className={room.champ}>
          <Crown />
          <p>{winners.length === 1 ? 'Kazanan' : 'Berabere'}</p>
          <h2 className={room.winner} role="status">
            {winners.length ? winners.map((w) => w.name).join(' ve ') : 'Herkes'}
          </h2>
          <p>
            {hands} {unit.toLocaleLowerCase('tr')} oynandı
          </p>
        </header>
        <ol className={room.podium}>
          {rank.map((row, i) => (
            <li key={row.index} className={leads.has(row.index) ? room.first : undefined}>
              <i>{i + 1}.</i>
              <span>
                {row.name}
                {won(row.index) > 1 ? <small>{won(row.index)} oyun aldı</small> : null}
              </span>
              <b>{minus(row.total)}</b>
            </li>
          ))}
        </ol>
        <footer>
          <button type="button" className={room.primary} onClick={onRematch}>
            Rövanş
          </button>
          <button type="button" className={css.wa} onClick={onShare}>
            <MessageCircle size={19} aria-hidden />
            Sonucu gruba at
          </button>
          <div className={css.links}>
            <button type="button" className={room.paperLink} onClick={onFix}>
              Son satırı düzelt
            </button>
            <button type="button" className={room.paperLink} onClick={onContinue}>
              Oyuna devam et
            </button>
            <button type="button" className={room.paperLink} onClick={onNew}>
              Yeni kadro
            </button>
            {install ? <InstallButton className={room.paperLink} /> : null}
          </div>
        </footer>
        <div className={css.scrollX}>
          <table className={room.tally} style={{ minWidth: 56 + pad.names.length * 56 }}>
            <caption>{unit === 'Tur' ? 'Tur tur puanlar' : 'El el puanlar'}</caption>
            <thead>
              <tr>
                <th scope="col">{unit}</th>
                {pad.names.map((_, i) => (
                  <th key={i} scope="col">
                    {displayName(pad, i)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pad.rounds.map((round, r) => (
                <tr key={r}>
                  <th scope="row">{round.pen ? 'Ceza' : nos[r]}</th>
                  {round.s.map((value, i) => (
                    <td key={i}>{value === 0 && (round.pen || pad.start) ? '·' : minus(value)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Toplam</th>
                {sums.map((sum, i) => (
                  <td key={i} className={leads.has(i) ? room.lead : undefined}>
                    {minus(sum)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}
