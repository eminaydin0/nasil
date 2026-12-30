import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoice } from '../src/lib/voice.js';

/** Aynı odadaki telefonlar: mesajlar anında herkese gider; sahte bağlantı, yanıt gelince kurulur. */
function room(t, ids, { works = () => true } = {}) {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] });
  const log = [];
  const events = [];
  const phones = {};
  const pcs = [];
  const settle = async () => {
    for (let i = 0; i < 40; i += 1) await Promise.resolve();
  };
  for (const id of ids) {
    phones[id] = createVoice({
      me: id,
      send: (msg) => {
        log.push(msg);
        const copy = structuredClone(msg);
        queueMicrotask(() => ids.forEach((other) => other !== id && phones[other].handle(copy)));
      },
      onEvent: (event) => events.push(event),
      createAudio: () => ({ play: () => Promise.resolve() }),
      createPeer: () => {
        const pc = {
          iceGatheringState: 'complete', signalingState: 'stable', connectionState: 'new', closed: false, owner: id,
          addTrack() {},
          createOffer: async () => ({ type: 'offer', sdp: 'teklif' }),
          createAnswer: async () => ({ type: 'answer', sdp: 'yanit' }),
          setLocalDescription: async (d) => {
            pc.localDescription = d;
            pc.signalingState = d.type === 'offer' ? 'have-local-offer' : 'stable';
            if (d.type === 'answer') pc.go();
          },
          setRemoteDescription: async (d) => {
            if (d.type === 'answer') {
              pc.signalingState = 'stable';
              pc.go();
            }
          },
          go: () => works() && pc.set('connected'),
          set: (state) => {
            pc.connectionState = state;
            pc.onconnectionstatechange?.();
          },
          getReceivers: () => [{ getSynchronizationSources: () => [{ audioLevel: pc.level ?? 0 }] }],
          close: () => {
            pc.closed = true;
          },
        };
        pcs.push(pc);
        return pc;
      },
    });
    phones[id].setPeople(ids);
  }
  const media = () => {
    const track = { enabled: true, stopped: false, stop: () => (track.stopped = true) };
    return { track, getTracks: () => [track] };
  };
  t.after(() => Object.values(phones).forEach((phone) => phone.destroy()));
  const pass = async (ms) => {
    for (let gone = 0; gone < ms; gone += 1000) {
      t.mock.timers.tick(1000);
      await settle();
    }
  };
  return { phones, log, events, pcs, media, settle, pass, live: () => pcs.filter((pc) => !pc.closed) };
}
const states = (phone) => phone.snapshot().members.map((m) => `${m.id}:${m.state}`).sort();

test('üç kişi katılınca herkes herkese bir kez bağlanır', async (t) => {
  const r = room(t, ['a', 'b', 'c']);
  for (const id of ['b', 'a', 'c']) {
    r.phones[id].join(r.media());
    await r.settle();
  }
  for (const id of ['a', 'b', 'c']) assert.deepEqual(states(r.phones[id]), ['a:on', 'b:on', 'c:on']);
  assert.equal(r.live().length, 6);
  assert.deepEqual(r.events, ['connected', 'connected', 'connected']);
  await r.pass(30000);
  assert.equal(r.pcs.length, 6);
});

test('katılmayan yalnız kimlerin konuştuğunu görür, bağlantı açılmaz', async (t) => {
  const r = room(t, ['a', 'b']);
  r.phones.a.join(r.media());
  await r.settle();
  assert.deepEqual(states(r.phones.b), ['a:on']);
  assert.equal(r.phones.b.snapshot().joined, false);
  assert.equal(r.pcs.length, 0);
});

test('çıkınca mikrofon kapanır, bağlantılar kesilir, diğerleri görür', async (t) => {
  const r = room(t, ['a', 'b']);
  const mine = r.media();
  r.phones.a.join(mine);
  r.phones.b.join(r.media());
  await r.settle();
  r.phones.a.leave();
  await r.settle();
  assert.equal(mine.track.stopped, true);
  assert.equal(r.live().length, 0);
  assert.deepEqual(states(r.phones.b), ['b:on']);
});

test('mikrofonu kapatmak sesi keser ve diğerlerine haber verir', async (t) => {
  const r = room(t, ['a', 'b']);
  const mine = r.media();
  r.phones.a.join(mine);
  r.phones.b.join(r.media());
  await r.settle();
  r.phones.a.setMuted(true);
  await r.settle();
  assert.equal(mine.track.enabled, false);
  assert.equal(r.phones.b.snapshot().members.find((m) => m.id === 'a').muted, true);
  r.phones.a.listen(0.9);
  assert.deepEqual(r.phones.a.snapshot().speaking, []);
});

test('masada oturmayanın mesajı yok sayılır, çıkarılanın sesi kesilir', async (t) => {
  const r = room(t, ['a', 'b']);
  r.phones.b.join(r.media());
  r.phones.a.join(r.media());
  await r.settle();
  assert.equal(r.phones.a.handle({ type: 'voice', op: 'here', id: 'yabanci', sid: 'x' }), true);
  assert.equal(states(r.phones.a).length, 2);
  r.phones.a.setPeople(['a']);
  r.phones.b.setPeople(['b']);
  assert.deepEqual(states(r.phones.a), ['a:on']);
  assert.equal(r.live().length, 0);
  assert.equal(r.phones.a.handle({ type: 'chat' }), false);
});

test('bağlantı kurulamazsa yeniden dener, sonra bağlanamadı der ve bir kez sayar', async (t) => {
  let ok = false;
  const r = room(t, ['a', 'b'], { works: () => ok });
  r.phones.a.join(r.media());
  r.phones.b.join(r.media());
  await r.settle();
  assert.deepEqual(states(r.phones.a), ['a:on', 'b:connecting']);
  await r.pass(60000);
  assert.deepEqual(states(r.phones.a), ['a:on', 'b:failed']);
  assert.deepEqual(r.events, ['failed']);
  assert.equal(r.live().length, 2);
  ok = true;
  await r.pass(40000);
  assert.deepEqual(states(r.phones.a), ['a:on', 'b:on']);
  assert.deepEqual(states(r.phones.b), ['a:on', 'b:on']);
});

test('kopan bağlantı kendiliğinden yeniden kurulur', async (t) => {
  const r = room(t, ['a', 'b']);
  r.phones.a.join(r.media());
  r.phones.b.join(r.media());
  await r.settle();
  r.live().forEach((pc) => pc.set('disconnected'));
  await r.pass(12000);
  assert.deepEqual(states(r.phones.a), ['a:on', 'b:on']);
  assert.deepEqual(states(r.phones.b), ['a:on', 'b:on']);
  assert.equal(r.live().length, 2);
});

test('çıkıp yeniden giren (yenilenen sayfa) yeni bağlantı alır', async (t) => {
  const r = room(t, ['a', 'b']);
  for (const who of ['a', 'b']) {
    r.phones[who].join(r.media());
    await r.settle();
  }
  for (const who of ['a', 'b']) {
    r.phones[who].leave();
    r.phones[who].join(r.media());
    await r.settle();
    assert.deepEqual(states(r.phones.a), ['a:on', 'b:on']);
    assert.deepEqual(states(r.phones.b), ['a:on', 'b:on']);
    assert.equal(r.live().length, 2);
  }
});

test('konuşanın ışığı yanar, susunca söner', async (t) => {
  const r = room(t, ['a', 'b']);
  r.phones.a.join(r.media());
  r.phones.b.join(r.media());
  await r.settle();
  const pc = r.live().find((p) => p.owner === 'b');
  pc.level = 0.3;
  r.phones.b.listen(0);
  assert.deepEqual(r.phones.b.snapshot().speaking, ['a']);
  pc.level = 0;
  t.mock.timers.tick(600);
  r.phones.b.listen(0);
  assert.deepEqual(r.phones.b.snapshot().speaking, []);
});
