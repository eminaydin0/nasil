import { NAMES } from '../../lib/satranc/teach';
import type { Color, PieceSymbol } from '../../lib/satranc/types';

type Props = { type: PieceSymbol; color: Color; theme: string; className?: string };

/** Taşın fotoğrafı: üç boyutlu takımdan çekildi (scripts/satranc-gorseller). */
export default function PieceImg({ type, color, theme, className }: Props) {
  return <img src={`/media/satranc/${theme}-${color}${type}.webp`} alt="" title={NAMES[type]} width="256" height="256" draggable={false} decoding="async" className={className} />;
}
