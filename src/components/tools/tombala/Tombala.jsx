import { useState } from 'react';
import { Printer, Shuffle, Smartphone } from 'lucide-react';
import TombalaTorba from './TombalaTorba';
import TombalaKartYazdir from './TombalaKartYazdir';
import TombalaDijitalKart from './TombalaDijitalKart';

const TABS = [
  { id: 'torba', label: 'Torba', hint: 'Sayı çek', icon: Shuffle },
  { id: 'kart', label: 'Kart yazdır', hint: 'PDF / kâğıt', icon: Printer },
  { id: 'telefon', label: 'Telefonda oyna', hint: 'Dijital kart', icon: Smartphone },
];

export default function Tombala() {
  const [active, setActive] = useState('torba');

  return (
    <div className="tombala-app">
      <div className="tombala-tabs" role="tablist" aria-label="Tombala bölümleri">
        {TABS.map(({ id, label, hint, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tombala-tab-${id}`}
            aria-selected={active === id}
            aria-controls={`tombala-panel-${id}`}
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

      <div
        role="tabpanel"
        id={`tombala-panel-${active}`}
        aria-labelledby={`tombala-tab-${active}`}
        className="tombala-panel"
      >
        {active === 'torba' ? <TombalaTorba /> : null}
        {active === 'kart' ? <TombalaKartYazdir /> : null}
        {active === 'telefon' ? <TombalaDijitalKart /> : null}
      </div>
    </div>
  );
}
