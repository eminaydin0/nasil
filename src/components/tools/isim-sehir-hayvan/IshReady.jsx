import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { seatName } from '../../../lib/ishGame';
import { tint } from '../ui/tint';
import { playBeeps, unlockAudio, vibrate } from '../party/useCountdown';

/**
 * Tur arası: herkes "Hazırım" der, hepsi hazır olunca 5'ten geri sayılır.
 * @param until   geri sayımın bittiği an (bu telefonun saatiyle); 0 ise sayım yok
 * @param needed  beklenen oyuncular (bağlı olanlar)
 */
export function ReadyPanel({ table, me, needed, until, onReady, onForce, list = true }) {
  const { players, ready } = table;
  const mine = ready.includes(me);
  const count = needed.filter((id) => ready.includes(id)).length;

  if (until) return <StartCountdown until={until} label={table.phase === 'over' ? 'Herkes hazır · yeni oyun başlıyor' : `Herkes hazır · ${table.rounds.length + 1}. harf geliyor`} />;
  const waiting = players.filter((p) => needed.includes(p.id) && !ready.includes(p.id)).map((p) => seatName(p, players.indexOf(p)));

  return (
    <section className="ish-ready" aria-label="Sıradaki harfe hazırlık">
      <div className="ish-ready-head">
        <strong>{{ lobby: 'Oyuna hazır mısın?', over: 'Yeni oyuna hazır mısın?' }[table.phase] || 'Sıradaki harfe hazır mısın?'}</strong>
        <span>
          <b>{count}</b>/{needed.length} hazır
        </span>
      </div>
      {list ? null : <p className="tk-note">{waiting.length ? `Bekleniyor: ${waiting.join(', ')}` : 'Herkes hazır'}</p>}
      <span className="ish-ready-meter" style={{ '--p': needed.length ? count / needed.length : 0 }} aria-hidden />
      <ul className="ish-seats" hidden={!list}>
        {players.map((player, i) => {
          const on = ready.includes(player.id);
          const away = !needed.includes(player.id);
          const name = seatName(player, i);
          return (
            <li key={player.id} className={`${on ? 'is-on' : ''}${away ? ' is-away' : ''}`} style={tint(i)}>
              <span className="ish-seat">
                {name.slice(0, 1).toLocaleUpperCase('tr')}
                {on ? (
                  <i className="ish-seat-tick">
                    <Check size={12} strokeWidth={4} aria-hidden />
                  </i>
                ) : null}
              </span>
              <small>{player.id === me ? 'Sen' : name}</small>
              <span className="sr-only">{on ? 'hazır' : away ? 'bağlı değil' : 'bekleniyor'}</span>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className={`tk-btn tk-btn--big${mine ? ' ish-ready-btn--on' : ' tk-btn--main'}`}
        aria-pressed={mine}
        onClick={() => {
          unlockAudio();
          onReady(!mine);
        }}
      >
        {mine ? (
          <>
            <Check size={20} strokeWidth={3} aria-hidden />
            Hazırsın · vazgeç
          </>
        ) : (
          'Hazırım'
        )}
      </button>
      {onForce ? (
        <button type="button" className="tk-btn tk-btn--quiet" onClick={onForce}>
          Beklemeden başlat
        </button>
      ) : (
        <p className="tk-note tk-note--center">Herkes hazır deyince 5 saniye sonra harf çekilir.</p>
      )}
    </section>
  );
}

function StartCountdown({ until, label }) {
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((until - Date.now()) / 1000)));
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [until]);
  useEffect(() => {
    if (left > 0) {
      playBeeps([[left === 1 ? 880 : 660, 90]]);
      vibrate(40);
    }
  }, [left]);
  return (
    <section className="ish-go" role="status" aria-live="assertive">
      <small>{label}</small>
      <span key={left} className="ish-go-num">
        {left || '!'}
      </span>
      <div className="ish-go-ring" style={{ '--p': left / 5 }} aria-hidden />
    </section>
  );
}
