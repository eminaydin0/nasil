import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Armchair, ArrowLeft, LogOut, UserPlus, X } from 'lucide-react';
import { gameOf } from '../../lib/masa';
import ChatDock from '../tools/ui/ChatDock';
import RoomInvite from '../tools/ui/RoomInvite';
import { ConfirmSheet, Sheet } from '../tools/ui/kit';
import { MasaContext } from '../tools/ui/masa';
import room from '../dost-kazigi/DostKazigi.module.css';
import Defter from './Defter';
import Games from './Games';
import Scene from './Scene';
import { useLate } from './usePeople';
import css from './Masa.module.css';

const PLAY = {
  batak: lazy(() => import('../batak/Batak')),
  pisti: lazy(() => import('../pisti/Pisti')),
  'dost-kazigi': lazy(() => import('../dost-kazigi/DostKazigi')),
  satranc: lazy(() => import('../satranc/Satranc')),
  ish: lazy(() => import('../tools/isim-sehir-hayvan/IsimSehirHayvan')),
  tombala: lazy(() => import('../tools/tombala/Tombala')),
};
// Kart masaları ve satranç ekranı kendisi kaplar; bu ikisi sayfa gibi akar, üst şeridi masa verir
const FLOWS = { ish: 'isim-sehir-hayvan', tombala: 'tombala' };

/**
 * Masanın görünen hali: oyun seçilmediyse masa, seçildiyse o oyun. Ses, sohbet ve defter üstte yaşar, oyun değişince kapanmaz.
 * onPick: masayı kuran için oyunu açar, misafir için istek yollar.
 */
export default function Room({ masa, host, me, people, online, chat, voice, lockChat, connected, onPick, onReport, onKick, onClear, onLeave }) {
  const [sheet, setSheet] = useState(null); // masa | invite | leave | clear
  const game = gameOf(masa.game);
  const Play = game ? PLAY[game.id] : null;
  const flow = game ? FLOWS[game.id] : null;
  const name = people[me]?.name ?? '';
  const wishes = Object.keys(masa.wishes).length;
  const news = host && wishes > 0;

  // Masayı kuranın sayfası açık mı; oyunlar da bunu kullanır
  const hostGone = useLate(!host && connected && !online.some((key) => key.startsWith('ev-')));
  const hostOnline = !hostGone;
  const cut = useLate(!connected, 1500);
  const lost = cut ? 'Bağlantı koptu, yeniden bağlanıyor…' : hostGone ? 'Masayı kuranın ekranı kapandı. Açınca sürer.' : '';

  const acts = useRef({});
  useEffect(() => {
    acts.current = { onReport, onLeave };
  });
  const value = useMemo(
    () => ({
      code: masa.code, host, me, name, people, chat, voice, lockChat, news, hostOnline,
      open: () => setSheet('masa'),
      leave: () => acts.current.onLeave(),
      report: (result) => acts.current.onReport?.(result),
    }),
    [masa.code, host, me, name, people, chat, voice, lockChat, news, hostOnline]
  );

  // Deftere yeni satır düşünce herkes kısa bir not görür
  const count = masa.log.length;
  const seen = useRef(count);
  const [noted, setNoted] = useState(null);
  const last = masa.log[count - 1];
  useEffect(() => {
    const fresh = count > seen.current;
    seen.current = count;
    if (!fresh || !last) return undefined;
    const show = window.setTimeout(() => setNoted(last), 0);
    const hide = window.setTimeout(() => setNoted(null), 6000);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [count, last]);

  // Oyun değişince pencere kapanır, sayfa baştan görünür
  const pick = (id) => {
    onPick(id);
    if (host) setSheet(null);
  };
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [masa.game]);

  const games = <Games masa={masa} people={people} host={host} me={me} onPick={pick} />;
  const leaveText = host ? 'Masa kapanır, defter silinir, arkadaşların kalkar.' : 'Masadan kalkarsın. Aynı bağlantıyla geri dönebilirsin.';
  return (
    <MasaContext.Provider value={value}>
      {flow ? (
        <div className={`tk-page ${css.flow}`} data-tool={flow}>
          <div className={css.flowBar}>
            <button type="button" className={room.masa} onClick={() => setSheet('masa')}>
              <Armchair size={18} aria-hidden />
              Masa
              {news ? <i /> : null}
            </button>
            <h1>{game.name}</h1>
          </div>
          <div className="tk-wrap">
            <div className="tk-stage">
              <div className="tk-stage-body">
                <Suspense fallback={<p className={css.loading}>{game.name} açılıyor…</p>}>
                  <Play key={game.id} />
                </Suspense>
              </div>
            </div>
          </div>
          {game.id === 'tombala' ? <ChatDock chat={chat} voice={voice} /> : null}
        </div>
      ) : Play ? (
        <div className={`${room.room} ${css.hold}`}>
          <Suspense fallback={<p className={css.loading}>{game.name} açılıyor…</p>}>
            <Play key={game.id} />
          </Suspense>
        </div>
      ) : (
        <div className={`tk-page ${room.room}`}>
          <div className={room.bar}>
            <Link to="/" className={room.icon} aria-label="Ana sayfaya dön">
              <ArrowLeft size={20} aria-hidden />
            </Link>
            <i />
            <button type="button" className={room.icon} onClick={() => setSheet('leave')} aria-label={host ? 'Masayı kapat' : 'Masadan kalk'}>
              <LogOut size={20} aria-hidden />
            </button>
          </div>
          <div className={css.hall}>
            <Scene masa={masa} people={people} me={me} online={online} voice={voice} onInvite={() => setSheet('invite')} />
            <div className={css.side}>
              <h1>{host ? 'Ne oynuyoruz?' : `${masa.people[0].name || 'Arkadaşın'} oyunu seçiyor`}</h1>
              <p role="status">{lost || (host ? (masa.people.length > 1 ? 'Oyuna dokun, herkesin ekranında açılsın.' : 'Arkadaşlarını çağır ya da bilgisayara karşı başla.') : 'Canın ne istiyorsa dokun, o da görsün.')}</p>
              {games}
              {masa.people.length < 2 ? (
                <button type="button" className={room.primary} onClick={() => setSheet('invite')}>
                  Arkadaşlarını çağır
                </button>
              ) : null}
            </div>
          </div>
          <ChatDock chat={chat} voice={voice} plain />
        </div>
      )}

      <div className={`tk-page ${room.room} ${css.over}`}>
        {noted ? (
          <p className={css.noted} role="status">
            {noted.winners.length ? `Deftere yazıldı: ${noted.winners.join(' ve ')} kazandı` : noted.draw ? 'Deftere yazıldı: berabere' : 'Bu oyunu bilgisayar aldı'}
          </p>
        ) : null}
        {sheet === 'masa' ? (
          <Sheet
            title="Masa"
            onClose={() => setSheet(null)}
            footer={
              <>
                <button type="button" className="tk-btn tk-btn--quiet" onClick={() => setSheet('leave')}>
                  {host ? 'Masayı kapat' : 'Masadan kalk'}
                </button>
                <button type="button" className="tk-btn tk-btn--main" onClick={() => setSheet('invite')}>
                  <UserPlus size={18} aria-hidden />
                  Çağır
                </button>
              </>
            }
          >
            <div className={css.sheet}>
              <h3>{host ? 'Oyunu değiştir' : 'Ne oynamak istersin?'}</h3>
              <p>{host ? 'Açık oyun olduğu yerde durur; geri dönünce sürer.' : `Dokunduğun oyunu ${masa.people[0].name || 'masayı kuran'} görür.`}</p>
              {games}
              <Defter masa={masa} me={me} />
              <ul className={css.people}>
                {masa.people.map((p) => (
                  <li key={p.id}>
                    <span>
                      {p.id === me ? `${people[p.id].name} (sen)` : people[p.id].name}
                      {p.id !== me && !online.includes(p.id) ? <small> bağlı değil</small> : null}
                    </span>
                    {host && p.id !== me ? (
                      <button type="button" className={room.icon} onClick={() => onKick(p.id)} aria-label={`${people[p.id].name} masadan çıksın`}>
                        <X size={18} aria-hidden />
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
              {host ? (
                <div className={css.links}>
                  <button type="button" className={room.link} onClick={() => pick(null)}>
                    Oyunu kapat, masaya dön
                  </button>
                  {count ? (
                    <button type="button" className={room.link} onClick={() => setSheet('clear')}>
                      Defteri sıfırla
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </Sheet>
        ) : null}
        {sheet === 'invite' ? (
          <Sheet title="Masaya çağır" onClose={() => setSheet(null)}>
            <RoomInvite code={masa.code} game="Masa" />
          </Sheet>
        ) : null}
        {sheet === 'clear' ? <ConfirmSheet title="Defteri sıfırla" text="Bütün galibiyetler silinir, geri gelmez." confirmText="Sıfırla" onClose={() => setSheet(null)} onConfirm={onClear} /> : null}
        {sheet === 'leave' ? <ConfirmSheet title={host ? 'Masayı kapat' : 'Masadan kalk'} text={leaveText} confirmText={host ? 'Kapat' : 'Kalk'} onClose={() => setSheet(null)} onConfirm={onLeave} /> : null}
      </div>
    </MasaContext.Provider>
  );
}
