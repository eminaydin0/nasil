import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MessageCircle, Shuffle, Trophy } from 'lucide-react';
import { splitTeams } from '../../lib/shuffle';
import { Segment } from './ui/kit';
import { tint } from './ui/tint';
import { useStored } from './ui/hooks';
import { handOffNames, rememberNames } from './ui/roster';
import ListEditor from './ui/ListEditor';
import ShareSheet from './ui/ShareSheet';

const COUNTS = [2, 3, 4, 5, 6];

function sanitize(raw) {
  const text = (list) => (Array.isArray(list) ? list.filter((n) => typeof n === 'string') : []);
  return {
    names: text(raw?.names).slice(0, 60),
    count: COUNTS.includes(raw?.count) ? raw.count : 2,
    teams: Array.isArray(raw?.teams) ? raw.teams.map(text) : [],
  };
}

export default function TeamGenerator() {
  const navigate = useNavigate();
  const [state, setState] = useStored('kuraline_takimlar_v1', sanitize);
  const [held, setHeld] = useState(null);
  const [share, setShare] = useState(false);
  const { names, count, teams } = state;

  const deal = () => {
    rememberNames(names);
    setHeld(null);
    setState({ ...state, teams: splitTeams(names, count) });
  };

  // Bir isme, sonra başka takımdaki isme dokun: yer değiştirirler. Takım başlığına dokun: oraya geçer.
  const tapName = (t, i) => {
    if (!held) return setHeld({ t, i });
    if (held.t === t) return setHeld(held.i === i ? null : { t, i });
    const next = teams.map((team) => [...team]);
    [next[held.t][held.i], next[t][i]] = [next[t][i], next[held.t][held.i]];
    setState({ ...state, teams: next });
    return setHeld(null);
  };
  const moveTo = (t) => {
    if (!held || held.t === t) return;
    const next = teams.map((team) => [...team]);
    next[t].push(...next[held.t].splice(held.i, 1));
    setState({ ...state, teams: next });
    setHeld(null);
  };

  return (
    <div className="tk-split">
      <div className="tk-stack" style={{ order: teams.length ? 0 : 1 }}>
        {teams.length ? (
          <>
            <div className="tk-teams" aria-live="polite">
              {teams.map((team, t) => (
                <section key={t} className="tk-tile tk-team" style={tint(t)}>
                  <h3>
                    Takım {t + 1}
                    <small>{team.length} kişi</small>
                  </h3>
                  {team.map((name, i) => (
                    <button key={`${name}-${i}`} type="button" aria-pressed={held?.t === t && held.i === i} onClick={() => tapName(t, i)}>
                      {name}
                    </button>
                  ))}
                  {held && held.t !== t ? (
                    <button type="button" onClick={() => moveTo(t)} style={{ justifyContent: 'center', borderStyle: 'dashed' }}>
                      Buraya geçsin
                    </button>
                  ) : null}
                </section>
              ))}
            </div>
            <p className="tk-note tk-note--center">
              {held ? 'Yer değişeceği ismi seç ya da takımını değiştir.' : 'Birini taşımak için adına dokun.'}
            </p>
            <div className="tk-row">
              <button type="button" className="tk-btn tk-btn--wa tk-grow" onClick={() => setShare(true)}>
                <MessageCircle size={18} aria-hidden />
                Takımları gruba at
              </button>
              <button
                type="button"
                className="tk-btn tk-grow"
                onClick={() => {
                  handOffNames(teams.map((_, t) => `Takım ${t + 1}`));
                  navigate('/araclar/skor-tablosu');
                }}
              >
                <Trophy size={17} aria-hidden />
                Skor tutmaya başla
              </button>
            </div>
            <p className="tk-note tk-note--center">
              Maç için diziliş lazımsa{' '}
              <Link to="/araclar/halisaha-takim-olusturucu" className="tk-link">
                halı saha sayfasına
              </Link>{' '}
              geç.
            </p>
          </>
        ) : (
          <div className="tk-teams" aria-hidden>
            {Array.from({ length: count }, (_, t) => (
              <div key={t} className="tk-tile tk-team" style={{ ...tint(t), minHeight: '9rem' }}>
                <h3>
                  Takım {t + 1}
                  <small>{names.length ? `${Math.ceil((names.length - t) / count)} kişi` : ''}</small>
                </h3>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="tk-stack">
        <ListEditor items={names} label="Kimler var?" placeholder="İsim yaz" onChange={(next) => setState({ ...state, names: next })} />
        <div>
          <span className="tk-label">Kaç takım?</span>
          <Segment label="Takım sayısı" value={count} onChange={(next) => setState({ ...state, count: next })} options={COUNTS.map((n) => ({ value: n, label: n }))} />
        </div>
        <button type="button" className="tk-btn tk-btn--main tk-btn--big" onClick={deal} disabled={names.length < count}>
          <Shuffle size={19} aria-hidden />
          {teams.length ? 'Yeniden karıştır' : 'Takımları kur'}
        </button>
        {names.length < count ? <p className="tk-note tk-note--center">{count} takım için en az {count} isim lazım.</p> : null}
      </div>

      {share ? (
        <ShareSheet
          onClose={() => setShare(false)}
          data={{
            tool: 'Takım Oluşturucu',
            path: '/araclar/takim-olusturucu',
            heading: 'Takımlar hazır',
            sub: `${teams.flat().length} kişi, ${teams.length} takım`,
            rows: teams.map((team, t) => ({ name: `Takım ${t + 1}: ${team.join(', ')}`, color: t })),
          }}
        />
      ) : null}
    </div>
  );
}
