import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CardFace } from '../dost-kazigi/PlayingCard';
import { trackEvent } from '../../utils/analytics';
import css from './HomePlayTables.module.css';

const card = (id) => ({ id, suit: id[0], rank: Number(id.slice(1)) });
const TABLES = [
  {
    id: 'pisti',
    title: 'Pişti',
    text: 'Ortadaki kartın aynısını at, yığını topla. Bilgisayara karşı ya da arkadaşınla online.',
    link: '/oyun/pisti/oyna',
    cards: ['S7', 'H7', 'D11'],
  },
  {
    id: 'batak',
    title: 'Batak',
    text: 'Kaç el alacağını söyle, sözünü tut. İhaleli, eşli, koz maça ya da gömmeli.',
    link: '/oyun/batak/oyna',
    cards: ['H1', 'S2', 'D13'],
  },
  {
    id: 'dost-kazigi',
    title: 'Dost Kazığı',
    text: 'Eşleşen kartları al, dostunun önüne yık. 2-4 kişi, botlarla ya da online.',
    link: '/oyun/dost-kazigi/oyna',
    cards: ['C3', 'H12', 'S13'],
  },
];

/** Tarayıcıda oynanan oyunlar: üstte satranç, altında kart masaları. Bölüm görünene kadar yüklenmez (HomePage'de lazy). */
export default function HomePlayTables() {
  return (
    <section className="home-block" aria-labelledby="home-play-title">
      <div className="home-block-head">
        <div>
          <p className="home-kicker">İndirmeden, üye olmadan</p>
          <h2 id="home-play-title">Kuralı okuma, masaya otur</h2>
        </div>
      </div>
      <Link to="/masa" className={css.masa} onClick={() => trackEvent('home_play_table', 'masa')}>
        <span className={css.copy}>
          <strong>Masa kur, grubu çağır</strong>
          <span className={css.text}>Bir kez toplanın; Batak biter, İsim Şehir başlar, kimse kalkmaz. Ses açık kalır, defter kim kaç kazandı yazar.</span>
          <span className={css.go}>
            Masayı kur
            <ArrowRight size={16} aria-hidden />
          </span>
        </span>
        <span className={css.felt} aria-hidden>
          <span className={css.defter}>
            <b>Defter</b>
            {[['Ali', 5, 2], ['Sen', 5, 1], ['Ece', 3, 0]].map(([name, a, b]) => (
              <span key={name}>
                {name}
                <i>{'|'.repeat(Math.min(a, 4))}</i>
                {b ? <i>{'|'.repeat(b)}</i> : null}
              </span>
            ))}
          </span>
        </span>
      </Link>
      <Link to="/oyun/satranc/oyna" className={css.chess} onClick={() => trackEvent('home_play_table', 'satranc')}>
        <img src="/media/satranc-masa.webp" alt="" width="1600" height="700" loading="lazy" decoding="async" />
        <span className={css.copy}>
          <strong>Satranç</strong>
          <span className={css.text}>Üç boyutlu tahtada bilgisayara karşı ya da arkadaşınla online. Bilmiyorsan oynarken öğretir.</span>
          <span className={css.go}>
            Hemen oyna
            <ArrowRight size={16} aria-hidden />
          </span>
        </span>
      </Link>
      <div className={css.grid}>
        {TABLES.map((table) => (
          <Link key={table.id} to={table.link} className={css.table} onClick={() => trackEvent('home_play_table', table.id)}>
            <span className={css.copy}>
              <strong>{table.title}</strong>
              <span className={css.text}>{table.text}</span>
              <span className={css.go}>
                Hemen oyna
                <ArrowRight size={16} aria-hidden />
              </span>
            </span>
            <span className={css.fan} aria-hidden>
              {table.cards.map((id) => (
                <CardFace key={id} card={card(id)} hidden plain />
              ))}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
