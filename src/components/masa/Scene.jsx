import { Plus } from 'lucide-react';
import { MAX_PEOPLE } from '../../lib/masa';
import Defter from './Defter';
import { useLate } from './usePeople';
import css from './Masa.module.css';

/** Oturanlar masanın çevresine eşit aralıkla dizilir; bakan kişi hep altta oturur. */
function spot(i, count) {
  const angle = Math.PI / 2 + (i / count) * Math.PI * 2;
  return { '--x': Math.cos(angle).toFixed(3), '--y': Math.sin(angle).toFixed(3) };
}

function Seat({ name, style, mine, gone, talking }) {
  const away = useLate(gone);
  return (
    <li style={style} className={`${css.seat} ${mine ? css.mine : ''} ${away ? css.away : ''} ${talking ? css.talking : ''}`}>
      <b>{name}</b>
      {away ? <small>bağlı değil</small> : null}
    </li>
  );
}

/** Masa: çevresinde oturanlar, ortasında defter. Boş sandalye daveti açar. */
export default function Scene({ masa, people, me, online, voice, onInvite }) {
  const at = Math.max(0, masa.people.findIndex((p) => p.id === me));
  const ring = [...masa.people.slice(at), ...masa.people.slice(0, at)];
  const empty = masa.people.length < MAX_PEOPLE ? Math.max(1, 4 - masa.people.length) : 0;
  const count = ring.length + empty;
  const talking = new Set(voice.joined ? voice.members.filter((m) => m.speaking).map((m) => m.id) : []);
  return (
    <div className={css.scene}>
      <div className={css.felt} />
      <Defter masa={masa} me={me} limit={6} />
      <ul className={css.seats}>
        {ring.map((p, i) => (
          <Seat key={p.id} name={people[p.id].name} style={spot(i, count)} mine={p.id === me} gone={p.id !== me && !online.includes(p.id)} talking={talking.has(p.id)} />
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <li key={`bos-${i}`} style={spot(ring.length + i, count)} className={css.seat}>
            <button type="button" onClick={onInvite} aria-label="Boş sandalye: arkadaşını çağır">
              <Plus size={18} aria-hidden />
              Çağır
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
