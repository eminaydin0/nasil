import { useEffect, useState } from 'react';
import { ClipboardList, Play, Printer } from 'lucide-react';
import { sanitizeState } from '../../../lib/isimSehirHayvan';
import { readStored, writeStored } from '../tombala/storage';
import { useCountdown } from '../party/useCountdown';
import IshOyun from './IshOyun';
import IshPuan from './IshPuan';
import IshYazdir from './IshYazdir';

const STORAGE_KEY = 'kuraline_isim_sehir_hayvan_v1';

const TABS = [
  { id: 'oyun', label: 'Oyun', hint: 'Harf + süre', icon: Play },
  { id: 'puan', label: 'Puan tablosu', hint: 'Tur tur', icon: ClipboardList },
  { id: 'kagit', label: 'Kâğıt yazdır', hint: 'PDF / A4', icon: Printer },
];

export default function IsimSehirHayvan() {
  const [active, setActive] = useState('oyun');
  const [game, setGame] = useState(() => sanitizeState(readStored(STORAGE_KEY, null)));
  // Sayaç burada yaşar: sekme değişse de tur süresi işlemeye devam eder.
  const [stopped, setStopped] = useState(false);
  const timer = useCountdown({ onFinish: () => setStopped(true) });

  useEffect(() => {
    writeStored(STORAGE_KEY, game);
  }, [game]);

  const patch = (changes) => setGame((prev) => ({ ...prev, ...(typeof changes === 'function' ? changes(prev) : changes) }));

  return (
    <div className="tombala-app">
      <div className="tombala-tabs" role="tablist" aria-label="İsim Şehir Hayvan bölümleri">
        {TABS.map(({ id, label, hint, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`ish-tab-${id}`}
            aria-selected={active === id}
            aria-controls={`ish-panel-${id}`}
            className={`tombala-tab${active === id ? ' tombala-tab--active' : ''}`}
            onClick={() => setActive(id)}
          >
            <Icon size={16} aria-hidden />
            <span>
              <strong>{label}</strong>
              <small>{hint}</small>
            </span>
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`ish-panel-${active}`} aria-labelledby={`ish-tab-${active}`}>
        {active === 'oyun' ? (
          <IshOyun
            game={game}
            patch={patch}
            timer={timer}
            stopped={stopped}
            setStopped={setStopped}
            onGoScores={() => setActive('puan')}
          />
        ) : null}
        {active === 'puan' ? <IshPuan game={game} patch={patch} /> : null}
        {active === 'kagit' ? <IshYazdir game={game} /> : null}
      </div>
    </div>
  );
}
