import { Link } from 'react-router-dom';
import { GUIDE_PATH, RULES } from '../../lib/satranc/guide';
import { Sheet } from '../tools/ui/kit.jsx';
import type { PieceSymbol } from '../../lib/satranc/types';
import PieceIcon from './PieceIcon';
import css from './Satranc.module.css';
import room from '../dost-kazigi/DostKazigi.module.css';

const ICONS: Record<string, PieceSymbol> = { Piyon: 'p', At: 'n', Fil: 'b', Kale: 'r', Vezir: 'q', Şah: 'k' };

export default function Rules({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Satranç nasıl oynanır?" onClose={onClose}>
      <ol className={room.rules}>
        {RULES.map((rule: string) => {
          const cut = rule.indexOf(':');
          const icon = ICONS[rule.slice(0, cut)];
          return (
            <li key={rule}>
              {icon ? <PieceIcon type={icon} color="w" className={css.ruleIcon} /> : null}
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
