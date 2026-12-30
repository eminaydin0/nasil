import { Mic, MicOff, PhoneOff } from 'lucide-react';
import { Sheet } from './kit';

/** Mikrofon düğmesi: konuşmada kaç kişi olduğunu, kendi mikrofonunun açık mı kapalı mı olduğunu gösterir. */
export function VoiceButton({ voice, className = '' }) {
  const { joined, muted, members } = voice;
  const Icon = joined && muted ? MicOff : Mic;
  const label = joined ? (muted ? 'Sesli konuşma, mikrofonun kapalı' : 'Sesli konuşma, mikrofonun açık') : members.length ? `Sesli konuşma, ${members.length} kişi konuşuyor` : 'Sesli konuş';
  return (
    <button type="button" className={`tk-dock-btn tk-voice-btn${joined ? (muted ? ' is-muted' : ` is-live${members.some((m) => m.mine && m.speaking) ? ' is-speaking' : ''}`) : ''} ${className}`} aria-label={label} onClick={() => voice.setOpen(true)}>
      <Icon size={22} aria-hidden />
      {members.length ? <i className="tk-dock-badge">{members.length}</i> : null}
    </button>
  );
}

/** O an konuşanların adı; masadaki adı ışıklandıramayan oyunlarda düğmelerin üstünde görünür. */
export function VoiceTalkers({ voice }) {
  const talking = voice.joined ? voice.members.filter((m) => m.speaking && !m.mine) : [];
  if (!talking.length) return null;
  return (
    <div className="tk-voice-talk" aria-hidden>
      {talking.map((m) => (
        <span key={m.id} style={{ '--c': `var(--tk-c${m.color % 6})` }}>
          <Mic size={13} />
          {m.name}
        </span>
      ))}
    </div>
  );
}

const noteOf = (m) => (m.state === 'failed' ? 'Ses bağlanamadı' : m.state === 'connecting' ? 'Bağlanıyor…' : m.muted ? 'Mikrofonu kapalı' : m.speaking ? 'Konuşuyor' : '');

export function VoiceSheet({ voice }) {
  const { joined, muted, members, full, busy, error } = voice;
  const failed = members.some((m) => m.state === 'failed');
  return (
    <Sheet
      title="Sesli konuşma"
      onClose={() => voice.setOpen(false)}
      footer={
        joined ? (
          <>
            <button type="button" className="tk-btn tk-btn--quiet" onClick={voice.leave}>
              <PhoneOff size={18} aria-hidden />
              Sesten çık
            </button>
            <button type="button" className="tk-btn tk-btn--main" onClick={voice.toggleMute}>
              {muted ? <Mic size={18} aria-hidden /> : <MicOff size={18} aria-hidden />}
              {muted ? 'Sesimi aç' : 'Sesimi kapat'}
            </button>
          </>
        ) : (
          <button type="button" className="tk-btn tk-btn--main" onClick={voice.join} disabled={busy || full}>
            <Mic size={18} aria-hidden />
            {full ? 'Konuşma dolu (6 kişi)' : busy ? 'Mikrofon açılıyor…' : 'Sese katıl'}
          </button>
        )
      }
    >
      <div className="tk-stack">
        {members.length ? (
          <ul className="tk-voice-list">
            {members.map((m) => (
              <li key={m.id} className={m.speaking ? 'is-speaking' : ''} style={{ '--c': `var(--tk-c${m.color % 6})` }}>
                <i aria-hidden>{m.name.slice(0, 1).toLocaleUpperCase('tr')}</i>
                <strong>{m.mine ? `${m.name} (sen)` : m.name}</strong>
                <small>{noteOf(m)}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="tk-note">Şu an konuşan yok. Sen katılınca masadakiler mikrofon düğmesinde görür.</p>
        )}
        {error ? (
          <p className="tk-note tk-note--bad" role="alert">
            {error}
          </p>
        ) : null}
        {failed ? <p className="tk-note">Bazı internet hatları doğrudan bağlantıya izin vermiyor. Wi-Fi ile mobil veri arasında geçiş yapmak işe yarayabilir.</p> : null}
        <p className="tk-note">
          Ses telefondan telefona doğrudan gider, kaydedilmez. Bunun için telefonlar birbirinin internet adresini (IP) görür; tanıdıklarınla kullan. Aynı odadaysanız açmayın, ses yankılanır.
        </p>
      </div>
    </Sheet>
  );
}
