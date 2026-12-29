import { Link } from 'react-router-dom';
import { Sheet } from '../tools/ui/kit.jsx';
import { GUIDE_PATH, RULES } from '../../lib/pisti/guide';
import css from '../dost-kazigi/DostKazigi.module.css';

/** "Nasıl oynanır?" penceresi: bu masada geçerli kurallar. */
export default function Rules({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Pişti nasıl oynanır?" onClose={onClose}>
      <ol className={css.rules}>
        {RULES.map((rule: string) => {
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
        Pişti rehberini aç
      </Link>
    </Sheet>
  );
}
