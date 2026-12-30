import { isLive } from '../../../lib/visits';
import { AdminBadge } from '../adminUi';
import { clock } from './visitFormat';

/** "Şu an sitede" ya da "Çıktı 14:32". */
export default function VisitStatus({ visit }) {
  return isLive(visit) ? (
    <AdminBadge tone="green" dot>
      Şu an sitede
    </AdminBadge>
  ) : (
    <AdminBadge>Çıktı {clock(visit.lastAt)}</AdminBadge>
  );
}
