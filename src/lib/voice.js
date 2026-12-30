/**
 * Masada sesli konuşma: ses telefondan telefona doğrudan gider (WebRTC), sunucuya uğramaz, kaydedilmez.
 * Odanın yayın kanalı yalnız tanışma için kullanılır. React'ten bağımsızdır; useVoice sarar.
 *
 * Mesajlar (hepsi { type: 'voice', id, sid }):
 *   here  konuşmada olan kendini duyurur: { muted }, birkaç saniyede bir yinelenir
 *   bye   konuşmadan çıktı
 *   offer / answer  bağlantı bilgisi: { to, toSid, n, sdp }
 * sid: o katılımın numarası. Sayfası yenilenen kişi yeni sid ile gelir, eski bağlantısı bırakılır.
 */

export const MAX_VOICES = 6; // herkes herkese bağlanır; fazlası telefonu ve interneti yorar
export const HERE_EVERY = 3000;
const GONE_AFTER = 11000; // bu kadar duyuru gelmezse çıkmış sayılır
const TRY_FOR = 12000; // bir bağlantı denemesine tanınan süre
const DROP_GRACE = 6000; // kısa kopmalar kendiliğinden düzelir
const FAST_TRIES = 3; // bundan sonra "bağlanamadı" yazılır, arada bir yine denenir
const SLOW_RETRY = 30000;
const GATHER_FOR = 2000;
const MAX_SDP = 30000;
const LOUD = 0.02;
const QUIET_AFTER = 500;

const ICE = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] };
const newSid = () => Math.random().toString(36).slice(2, 12);

/** Bağlantı yolları tek pakette gitsin diye toplanmalarını bekler: oda kanalından az mesaj geçer. */
function gathered(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      pc.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    const check = () => pc.iceGatheringState === 'complete' && finish();
    const timer = setTimeout(finish, GATHER_FOR);
    pc.addEventListener('icegatheringstatechange', check);
  });
}

/**
 * @param me        bu telefonun oyuncu kimliği
 * @param send      odanın send fonksiyonu
 * @param onChange  görünen durum değişince çağrılır (snapshot al)
 * @param onEvent   'connected' | 'failed': kişi başına bir kez, yalnız bağlantıyı başlatan sayar
 * @param createPeer, createAudio, now  testte değiştirilir
 */
export function createVoice({
  me,
  send,
  onChange = () => {},
  onEvent = () => {},
  createPeer = () => new RTCPeerConnection(ICE),
  createAudio = () => new Audio(),
  now = Date.now,
}) {
  let people = new Set();
  let stream = null;
  let sid = null;
  let muted = false;
  let attempt = 0;
  let timer = 0;
  const others = new Map(); // id → { sid, muted, at }: konuşmada olduğunu duyuranlar
  const peers = new Map(); // id → bağlantı
  const heard = new Map(); // id → son sesin anı
  let speaking = [];

  const emit = (op, extra) => send({ type: 'voice', id: me, sid, op, ...extra });
  const here = () => emit('here', { muted });
  const starts = (id) => me < id; // iki taraf aynı anda aramasın

  const release = (peer) => {
    peer.dead = true;
    peer.pc.onconnectionstatechange = null;
    peer.pc.ontrack = null;
    peer.pc.close();
    if (peer.audio) peer.audio.srcObject = null;
  };
  const drop = (id) => {
    const peer = peers.get(id);
    if (peer) release(peer);
    peers.delete(id);
    heard.delete(id);
  };

  const open = (id, theirSid, n, before) => {
    if (before) release(before);
    const pc = createPeer();
    const peer = {
      pc, sid: theirSid, n, state: 'connecting', since: now(), audio: null, dead: false,
      tries: (before?.tries ?? 0) + 1, counted: before?.counted ?? { on: false, failed: false },
    };
    peers.set(id, peer);
    pc.ontrack = ({ track, streams }) => {
      if (track.kind !== 'audio') return;
      peer.audio ??= createAudio();
      peer.audio.autoplay = true;
      peer.audio.srcObject = streams[0] ?? new MediaStream([track]);
      peer.audio.play()?.catch(() => {}); // engellenirse ilk dokunuşta resume() açar
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        peer.state = 'on';
        peer.tries = 0;
        if (!peer.counted.on && starts(id)) onEvent('connected');
        peer.counted.on = true;
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        peer.state = 'lost';
        peer.since = now();
      }
      onChange();
    };
    for (const track of stream.getTracks()) pc.addTrack(track, stream);
    onChange();
    return peer;
  };

  const call = async (id, theirSid) => {
    const before = peers.get(id);
    const peer = open(id, theirSid, ++attempt, before?.sid === theirSid ? before : (drop(id), undefined));
    try {
      await peer.pc.setLocalDescription(await peer.pc.createOffer());
      await gathered(peer.pc);
      if (!peer.dead) emit('offer', { to: id, toSid: theirSid, n: peer.n, sdp: peer.pc.localDescription.sdp });
    } catch {
      if (!peer.dead) peer.state = 'lost';
    }
  };

  const answer = async (id, msg) => {
    const before = peers.get(id);
    if (before?.sid === msg.sid && before.n >= msg.n) return;
    const peer = open(id, msg.sid, msg.n, before?.sid === msg.sid ? before : (drop(id), undefined));
    try {
      await peer.pc.setRemoteDescription({ type: 'offer', sdp: msg.sdp });
      await peer.pc.setLocalDescription(await peer.pc.createAnswer());
      await gathered(peer.pc);
      if (!peer.dead) emit('answer', { to: id, toSid: msg.sid, n: msg.n, sdp: peer.pc.localDescription.sdp });
    } catch {
      if (!peer.dead) peer.state = 'lost';
    }
  };

  /** Bağlantısı olmayanı arar, takılanı yeniden dener, gideni siler. */
  const tend = () => {
    const at = now();
    for (const [id, other] of others) {
      if (at - other.at > GONE_AFTER && peers.get(id)?.state !== 'on') {
        others.delete(id);
        drop(id);
      }
    }
    if (sid) {
      for (const [id, other] of others) {
        const peer = peers.get(id);
        if (peer && peer.sid === other.sid) {
          const slow = peer.tries >= FAST_TRIES;
          const wait = peer.state === 'connecting' ? TRY_FOR : DROP_GRACE;
          const stuck = peer.state !== 'on' && at - peer.since > wait;
          if (stuck && slow && !peer.counted.failed && !peer.counted.on) {
            peer.counted.failed = true;
            if (starts(id)) onEvent('failed');
          }
          if (stuck && starts(id) && (!slow || at - peer.since > SLOW_RETRY)) call(id, other.sid);
        } else if (starts(id)) call(id, other.sid);
      }
    }
    onChange();
  };

  const beat = () => {
    if (sid) here();
    tend();
  };
  const wake = () => {
    if (!timer) timer = setInterval(beat, HERE_EVERY);
  };

  const snapshot = () => ({
    joined: Boolean(sid),
    muted,
    speaking,
    members: [
      ...(sid ? [{ id: me, muted, state: 'on' }] : []),
      ...Array.from(others, ([id, other]) => {
        const peer = peers.get(id);
        const failed = peer && peer.state !== 'on' && (peer.counted.failed || peer.tries > FAST_TRIES);
        return { id, muted: other.muted, state: !sid || peer?.state === 'on' ? 'on' : failed ? 'failed' : 'connecting' };
      }),
    ],
  });

  const leave = () => {
    if (!sid) return;
    emit('bye');
    for (const id of [...peers.keys()]) drop(id);
    for (const track of stream.getTracks()) {
      track.onended = null;
      track.stop();
    }
    stream = null;
    sid = null;
    muted = false;
    speaking = [];
    onChange();
  };

  return {
    snapshot,
    leave,

    join(media, onLost = () => {}) {
      if (sid) return;
      stream = media;
      sid = newSid();
      muted = false;
      for (const track of media.getTracks()) {
        track.onended = () => {
          leave();
          onLost();
        };
      }
      wake();
      beat();
    },

    setMuted(next) {
      if (!sid) return;
      muted = next;
      for (const track of stream.getTracks()) track.enabled = !next;
      here();
      onChange();
    },

    /** Masada oturanlar: kalkanın ya da çıkarılanın sesi hemen kesilir. */
    setPeople(ids) {
      people = new Set(ids);
      let changed = false;
      for (const id of [...others.keys()]) {
        if (people.has(id)) continue;
        others.delete(id);
        drop(id);
        changed = true;
      }
      if (changed) onChange();
    },

    /** Odadan gelen mesaj sesle ilgiliyse işler ve true döner. */
    handle(msg) {
      if (msg?.type !== 'voice') return false;
      const { id, op } = msg;
      if (typeof id !== 'string' || typeof msg.sid !== 'string' || id === me || !people.has(id)) return true;
      if (op === 'here') {
        const known = others.get(id);
        const fresh = known?.sid !== msg.sid;
        others.set(id, { sid: msg.sid, muted: Boolean(msg.muted), at: now() });
        wake();
        if (fresh && sid) here(); // yeni gelen de beni beklemeden görsün
        if (fresh) tend();
        else if (known.muted !== Boolean(msg.muted)) onChange();
      }
      if (op === 'bye' && others.get(id)?.sid === msg.sid) {
        others.delete(id);
        drop(id);
        onChange();
      }
      if (!sid || msg.to !== me || msg.toSid !== sid || typeof msg.sdp !== 'string' || msg.sdp.length > MAX_SDP || !Number.isInteger(msg.n)) return true;
      if (op === 'offer' && !starts(id)) answer(id, msg);
      if (op === 'answer') {
        const peer = peers.get(id);
        if (peer?.n === msg.n && peer.pc.signalingState === 'have-local-offer') {
          peer.pc.setRemoteDescription({ type: 'answer', sdp: msg.sdp }).catch(() => {
            peer.state = 'lost';
          });
        }
      }
      return true;
    },

    /** Kimin konuştuğunu günceller. myLevel: kendi mikrofonunun düzeyi (0-1). */
    listen(myLevel) {
      const at = now();
      if (!muted && myLevel > LOUD) heard.set(me, at);
      for (const [id, { pc }] of peers) {
        const source = pc.getReceivers?.()[0]?.getSynchronizationSources?.()[0];
        if (source?.audioLevel > LOUD) heard.set(id, at);
      }
      const next = [...heard].filter(([id, last]) => at - last < QUIET_AFTER && !(id === me && muted)).map(([id]) => id).sort();
      if (next.join() === speaking.join()) return;
      speaking = next;
      onChange();
    },

    /** Tarayıcı sesi dokunuş olmadan açmadıysa dokununca açar. */
    resume() {
      for (const { audio } of peers.values()) if (audio?.paused) audio.play()?.catch(() => {});
    },

    destroy() {
      leave();
      clearInterval(timer);
      timer = 0;
      others.clear();
    },
  };
}
