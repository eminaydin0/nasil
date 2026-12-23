import { Link } from 'react-router-dom';
import { Sheet } from '../tools/ui/kit.jsx';
import { GUIDE, GUIDE_PATH } from '../../lib/dostKazigi/guide';
import css from './DostKazigi.module.css';

/** "Nasıl oynanır?" penceresi; metin rehber sayfasıyla aynı kaynaktan gelir. */
export default function Rules({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Nasıl oynanır?" onClose={onClose}>
      <ol className={css.rules}>
        {GUIDE.rules.map((rule: string) => {
          const cut = rule.indexOf(':');
          return (
            <li key={rule}>
              <strong>{rule.slice(0, cut)}</strong>
              {rule.slice(cut + 1).trim()}
            </li>
          );
        })}
      </ol>
      <Link to={GUIDE_PATH} className={css.link}>
        Rehber sayfasını aç
      </Link>
    </Sheet>
  );
}
