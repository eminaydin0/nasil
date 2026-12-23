import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CircleHelp, LogOut, Volume2, VolumeX } from 'lucide-react';
import { GUIDE_PATH } from '../../lib/dostKazigi/guide';
import type { View } from '../../lib/dostKazigi/types';
import { isMuted, setMuted } from './sound';
import css from './DostKazigi.module.css';

/** Üst şerit: rehbere dönüş, tur bilgisi, kurallar, masadan kalkma. */
export default function Shell({ view, onRules, onQuit, children }: { view?: View | null; onRules?: () => void; onQuit?: () => void; children: ReactNode }) {
  const [quiet, setQuiet] = useState(isMuted);
  return (
    <>
      <div className={css.bar}>
        <Link to={GUIDE_PATH} className={css.icon} aria-label="Dost Kazığı rehberine dön">
          <ArrowLeft size={20} aria-hidden />
        </Link>
        {view ? (
          <>
            <h1>Dost Kazığı</h1>
            <span>
              Tur {view.round}/{view.maxRounds}
            </span>
          </>
        ) : null}
        <i />
        <button
          type="button"
          className={css.icon}
          aria-pressed={!quiet}
          aria-label={quiet ? 'Sesi aç' : 'Sesi kapat'}
          onClick={() => {
            setMuted(!quiet);
            setQuiet(!quiet);
          }}
        >
          {quiet ? <VolumeX size={20} aria-hidden /> : <Volume2 size={20} aria-hidden />}
        </button>
        {onRules ? (
          <button type="button" className={css.icon} onClick={onRules} aria-label="Nasıl oynanır?">
            <CircleHelp size={20} aria-hidden />
          </button>
        ) : null}
        {onQuit ? (
          <button type="button" className={css.icon} onClick={onQuit} aria-label="Masadan kalk">
            <LogOut size={20} aria-hidden />
          </button>
        ) : null}
      </div>
      {children}
    </>
  );
}
