import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Armchair, CircleHelp, LogOut, Volume2, VolumeX } from 'lucide-react';
import { GUIDE_PATH } from '../../lib/dostKazigi/guide';
import type { View } from '../../lib/dostKazigi/types';
import { useMasa } from '../tools/ui/masa.js';
import { isMuted, setMuted } from './sound';
import css from './DostKazigi.module.css';

type Props = { view?: View | null; title?: string; guide?: string; status?: ReactNode; onRules?: () => void; onQuit?: () => void; children: ReactNode };

/** Üst şerit: rehbere dönüş, tur bilgisi, kurallar, masadan kalkma. Pişti de bunu kullanır: adını, rehberini ve durum yazısını kendi verir. */
export default function Shell({ view, title = 'Dost Kazığı', guide = GUIDE_PATH, status, onRules, onQuit, children }: Props) {
  const info = status ?? (view ? `Tur ${view.round}/${view.maxRounds}` : null);
  const [quiet, setQuiet] = useState(isMuted);
  const masa = useMasa(); // ortak masada geri dönüş rehbere değil masayadır
  return (
    <>
      <div className={css.bar}>
        {masa ? (
          <button type="button" className={css.masa} onClick={masa.open}>
            <Armchair size={18} aria-hidden />
            <span>Masa</span>
            {masa.news ? <i /> : null}
          </button>
        ) : (
          <Link to={guide} className={css.icon} aria-label={`${title} rehberine dön`}>
            <ArrowLeft size={20} aria-hidden />
          </Link>
        )}
        {info ? (
          <>
            <h1>{title}</h1>
            <span>{info}</span>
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
        {onQuit && (!masa || masa.host) ? (
          <button type="button" className={css.icon} onClick={onQuit} aria-label="Masadan kalk">
            <LogOut size={20} aria-hidden />
          </button>
        ) : null}
      </div>
      {children}
    </>
  );
}
