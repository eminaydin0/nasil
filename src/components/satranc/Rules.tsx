import { Link } from 'react-router-dom';
import { GUIDE_PATH, RULES } from '../../lib/satranc/guide';
import { Sheet } from '../tools/ui/kit.jsx';
import room from '../dost-kazigi/DostKazigi.module.css';

export default function Rules({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Satranç nasıl oynanır?" onClose={onClose}>
      <ol className={room.rules}>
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
      <Link to={GUIDE_PATH} className={room.link}>
        Satranç rehberini aç
      </Link>
    </Sheet>
  );
}
