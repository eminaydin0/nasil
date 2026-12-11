import { formatClock } from './useCountdown';

/** Dairesel geri sayım göstergesi. Son 10 saniyede kırmızıya döner. */
export default function TimerRing({ left, total, label, size = 'md' }) {
  const ratio = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const urgent = total > 0 && left <= 10 && left > 0;

  return (
    <div className={`party-timer party-timer--${size}${urgent ? ' party-timer--urgent' : ''}`}>
      <svg viewBox="0 0 120 120" aria-hidden>
        <circle className="party-timer-track" cx="60" cy="60" r={radius} />
        <circle
          className="party-timer-bar"
          cx="60"
          cy="60"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
        />
      </svg>
      <div className="party-timer-text">
        <span className="party-timer-clock" role="timer" aria-live="off">
          {formatClock(left)}
        </span>
        {label ? <span className="party-timer-label">{label}</span> : null}
      </div>
    </div>
  );
}
