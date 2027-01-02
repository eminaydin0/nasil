import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import room from '../dost-kazigi/DostKazigi.module.css';
import css from './Masa.module.css';

/** Masaya oturmadan önceki sade ekran. */
export default function Notice({ title, text, onBack, children }) {
  return (
    <div className={`tk-page ${room.room}`}>
      <div className={room.bar}>
        <Link to="/" className={room.icon} aria-label="Ana sayfaya dön">
          <ArrowLeft size={20} aria-hidden />
        </Link>
      </div>
      <div className={css.entry}>
        <h1>{title}</h1>
        {text ? <p role="status">{text}</p> : null}
        {children}
        {onBack ? (
          <button type="button" className={room.secondary} onClick={onBack}>
            Kendi masamı kurayım
          </button>
        ) : null}
      </div>
    </div>
  );
}
