import { useRef, useState } from 'react';
import { Crown, Flag, MessageCircle, Pencil, Plus, RotateCcw, Settings2, Undo2 } from 'lucide-react';
import {
  VARIANTS, addRound, cleanScore, displayName, handCount, isOut, leaderIndexes, newPad, okeyRound,
  quickAdd, ranking, rematch, removeRound, sanitizePad, totals, updateRound,
} from '../../../lib/scorepad';
import { ConfirmSheet, Confetti, NameFields, Segment, Sheet } from '../ui/kit';
import { tint } from '../ui/tint';
import { useStored, useWakeLock } from '../ui/hooks';
import { clearHandOff, peekHandOff, rememberNames } from '../ui/roster';
import { padKey } from '../ui/saved';
import InstallButton from '../ui/InstallButton';
import ShareSheet from '../ui/ShareSheet';
import ScoreSheet from './ScoreSheet';

const COPY = {
  101: { tool: '101 Yazboz', path: '/araclar/101-yazboz', add: 'Eli yaz', rule: 'En düşük puan kazanır' },
  okey: { tool: 'Okey Sayacı', path: '/araclar/okey-sayaci', add: 'Eli bitiren kim?', rule: 'Sıfıra inen oyundan çıkar' },
  batak: { tool: 'Batak & King Yazboz', path: '/araclar/batak-yazboz', add: 'Eli yaz' },
  skor: { tool: 'Skor Tablosu', path: '/araclar/skor-tablosu', add: 'Tur puanı yaz' },
};

const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const minus = (n) => (n < 0 ? `−${-n}` : String(n));

function initPad(variant, raw) {
  const pad = sanitizePad(variant, raw);
  const names = variant === 'skor' ? peekHandOff() : null;
  if (!names) return pad;
  const list = names.slice(0, VARIANTS.skor.counts[1]).map((n) => n.slice(0, 20));
  return { ...newPad('skor'), phase: 'play', names: list, wins: list.map(() => 0) };
}

export default function Scorepad({ variant }) {
  const spec = VARIANTS[variant];
  const copy = COPY[variant];
  const [pad, setPad] = useStored(padKey(variant), (raw) => initPad(variant, raw));
  const [sheet, setSheet] = useState(null);
  const history = useRef([]);
  const [canUndo, setCanUndo] = useState(false);
  const close = () => setSheet(null);
  useWakeLock(pad.phase === 'play');

  const commit = (next) => {
    history.current = [...history.current.slice(-40), pad];
    setCanUndo(true);
    setPad(next);
  };
  const undo = () => {
    const previous = history.current.pop();
    if (previous) setPad(previous);
    setCanUndo(history.current.length > 0);
  };
  const reset = (next) => {
    history.current = [];
    setCanUndo(false);
    setPad(next);
  };

  if (pad.phase === 'setup') {
    return (
      <Setup
        variant={variant}
        pad={pad}
        onChange={setPad}
        onStart={() => {
          clearHandOff();
          rememberNames(pad.names);
          reset({ ...pad, phase: 'play', rounds: [], wins: pad.names.map(() => 0) });
        }}
      />
    );
  }

  const sums = totals(pad);
  const leads = new Set(leaderIndexes(pad));
  const hands = handCount(pad);
  const over = pad.phase === 'over';
  const rank = ranking(pad);
  const winners = rank.filter((row) => leads.has(row.index));
  const headline =
    winners.length === 1 ? `${winners[0].name} kazandı` : winners.length ? `${winners.map((w) => w.name).join(' ve ')} berabere` : 'Berabere';
  const progress = pad.start
    ? `${hands} el oynandı`
    : pad.limit
      ? `${Math.min(hands + (over ? 0 : 1), pad.limit)}. el / ${pad.limit}`
      : `${hands} ${variant === 'skor' ? 'tur' : 'el'} yazıldı`;

  const shareData = {
    tool: copy.tool,
    path: copy.path,
    heading: over ? headline : winners.length ? `${winners.map((w) => w.name).join(' ve ')} önde` : 'Oyun başladı',
    sub: [`${hands} ${variant === 'skor' ? 'tur' : 'el'} oynandı`, pad.low ? 'düşük puan kazanır' : null].filter(Boolean).join(' · '),
    rows: rank.map((row) => ({ name: row.name, value: minus(row.total), lead: leads.has(row.index), color: row.index })),
  };

  const presets =
    variant === '101'
      ? [
          { label: 'Bitti', value: -101 },
          { label: 'Okeyle', value: -202 },
          { label: 'Açmadı', value: pad.teams ? 404 : 202 },
        ]
      : null;

  const onTile = (index) => {
    if (over) return;
    if (variant === 'okey') {
      if (!isOut(pad, sums[index])) setSheet({ type: 'finish', index });
    } else setSheet({ type: 'entry' });
  };

  const sheets = (
    <>
      {sheet?.type === 'entry' ? (
        <ScoreSheet
          pad={pad}
          title={variant === 'skor' ? 'Tur puanı' : `${hands + 1}. el`}
          presets={presets}
          onClose={close}
          onSave={(values) => {
            commit(addRound(pad, values));
            close();
          }}
        />
      ) : null}
      {sheet?.type === 'edit' ? (
        <ScoreSheet
          pad={pad}
          title="Satırı düzelt"
          initial={pad.rounds[sheet.index].s}
          presets={presets}
          onClose={close}
          onSave={(values) => {
            commit(updateRound(pad, sheet.index, values));
            close();
          }}
          onDelete={() => {
            commit(removeRound(pad, sheet.index));
            close();
          }}
        />
      ) : null}
      {sheet?.type === 'finish' ? (
        <Sheet title={`${displayName(pad, sheet.index)} bitti`} onClose={close}>
          <div className="tk-stack">
            {[
              { drop: 2, label: 'Normal bitti' },
              { drop: 4, label: 'Okeyle ya da çift bitti' },
            ].map(({ drop, label }) => (
              <button
                key={drop}
                type="button"
                className="tk-btn tk-btn--big tk-btn--block"
                onClick={() => {
                  commit(okeyRound(pad, sheet.index, drop));
                  close();
                }}
              >
                {label} · diğerleri −{drop}
              </button>
            ))}
          </div>
        </Sheet>
      ) : null}
      {sheet?.type === 'penalty' ? (
        <Sheet title="Ceza kime?" onClose={close}>
          <div className="tk-stack">
            {pad.names.map((_, i) => (
              <button
                key={i}
                type="button"
                className="tk-btn tk-btn--block"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  commit(addRound(pad, pad.names.map((__, p) => (p === i ? 101 : 0)), { pen: true }));
                  close();
                }}
              >
                <span className="tk-dot" style={tint(i)} aria-hidden />
                {displayName(pad, i)}
                <span style={{ marginLeft: 'auto' }}>+101</span>
              </button>
            ))}
            <p className="tk-note">Ceza ayrı satıra yazılır, el sayısını artırmaz.</p>
          </div>
        </Sheet>
      ) : null}
      {sheet?.type === 'settings' ? (
        <SettingsSheet
          variant={variant}
          pad={pad}
          onClose={close}
          onNew={() => setSheet({ type: 'new' })}
          onSave={(next) => {
            rememberNames(next.names);
            commit(next);
            close();
          }}
        />
      ) : null}
      {sheet?.type === 'new' ? (
        <ConfirmSheet
          title="Yeni oyun"
          text="Bu oyunun puanları silinir, isimler kalır."
          confirmText="Yeni oyun aç"
          onClose={close}
          onConfirm={() => reset({ ...pad, phase: 'setup', rounds: [], wins: pad.names.map(() => 0) })}
        />
      ) : null}
      {sheet?.type === 'share' ? <ShareSheet data={shareData} onClose={close} /> : null}
    </>
  );

  const table = pad.rounds.length ? (
    <div className="tk-table-wrap">
      <table className="tk-table">
        <thead>
          <tr>
            <th scope="col">{variant === 'skor' ? 'Tur' : 'El'}</th>
            {pad.names.map((_, i) => (
              <th scope="col" key={i}>
                {displayName(pad, i)}
              </th>
            ))}
            <th aria-label="Düzelt" />
          </tr>
        </thead>
        <tbody>
          {pad.rounds
            .map((round, index) => ({ round, index, no: pad.rounds.slice(0, index + 1).filter((r) => !r.pen).length }))
            .reverse()
            .map(({ round, index, no }) => (
              <tr key={index} onClick={() => setSheet({ type: 'edit', index })}>
                <th scope="row">{round.pen ? 'Ceza' : no}</th>
                {round.s.map((value, i) => (
                  <td key={i} className={pad.low && value < 0 ? 'tk-neg' : pad.low && value >= 101 ? 'tk-pos' : undefined}>
                    {value === 0 && (round.pen || pad.start) ? '·' : pad.start || round.q ? signed(value) : minus(value)}
                  </td>
                ))}
                <td>
                  <button type="button" className="tk-link" aria-label={`${round.pen ? 'Ceza' : no} satırını düzelt`}>
                    <Pencil size={15} aria-hidden />
                  </button>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  ) : null;

  if (over) {
    return (
      <div className="tk-narrow tk-stack tk-stack--lg">
        <div className="tk-result">
          <Confetti />
          <div className="tk-tile tk-result-tile" style={winners.length === 1 ? tint(winners[0].index) : undefined} role="status">
            <small>{progress}</small>
            <strong>{headline}</strong>
          </div>
          <ol className="tk-rank">
            {rank.map((row, i) => (
              <li key={row.index}>
                <span>{i + 1}.</span>
                <span>
                  {row.name}
                  {pad.wins[row.index] + (leads.has(row.index) ? 1 : 0) > 1 ? (
                    <small className="tk-note"> · {pad.wins[row.index] + (leads.has(row.index) ? 1 : 0)} oyun aldı</small>
                  ) : null}
                </span>
                <strong>{minus(row.total)}</strong>
              </li>
            ))}
          </ol>
        </div>
        <div className="tk-stack">
          <button type="button" className="tk-btn tk-btn--wa tk-btn--big" onClick={() => setSheet({ type: 'share' })}>
            <MessageCircle size={20} aria-hidden />
            Sonucu gruba at
          </button>
          <button type="button" className="tk-btn tk-btn--main" onClick={() => reset(rematch(pad))}>
            <RotateCcw size={18} aria-hidden />
            Rövanş
          </button>
          <div className="tk-row">
            <button type="button" className="tk-btn tk-btn--quiet tk-grow" onClick={() => setPad({ ...pad, phase: 'play', limit: 0 })}>
              Oyuna devam et
            </button>
            <button type="button" className="tk-btn tk-btn--quiet tk-grow" onClick={() => setSheet({ type: 'new' })}>
              Yeni kadro
            </button>
          </div>
          {variant === '101' ? <InstallButton className="tk-btn tk-btn--quiet" /> : null}
        </div>
        {table}
        {sheets}
      </div>
    );
  }

  return (
    <div className="tk-stack">
      <div className="tk-row tk-row--between">
        <p className="tk-title">{progress}</p>
        <div className="tk-row">
          <button type="button" className="tk-iconbtn" onClick={undo} disabled={!canUndo} aria-label="Son işlemi geri al">
            <Undo2 size={19} aria-hidden />
          </button>
          <button type="button" className="tk-iconbtn" onClick={() => setSheet({ type: 'settings' })} aria-label="Ayarlar">
            <Settings2 size={19} aria-hidden />
          </button>
        </div>
      </div>

      <div className="tk-scores">
        {pad.names.map((_, i) => {
          const out = isOut(pad, sums[i]);
          const body = (
            <>
              <span className="tk-score-name">{displayName(pad, i)}</span>
              <span className="tk-score-total">{minus(sums[i])}</span>
              <span className="tk-score-sub">
                {out ? 'Çıktı' : leads.has(i) ? <Crown size={16} aria-label="Önde" /> : pad.wins[i] ? `${pad.wins[i]} oyun aldı` : ''}
              </span>
            </>
          );
          const className = `tk-tile tk-score${leads.has(i) ? ' tk-score--lead' : ''}${out ? ' tk-score--out' : ''}`;
          return spec.quick ? (
            <div key={i} className={className} style={tint(i)}>
              {body}
              <div className="tk-score-quick">
                <button type="button" onClick={() => commit(quickAdd(pad, i, -1))} aria-label={`${displayName(pad, i)} bir azalt`}>
                  −
                </button>
                <button type="button" onClick={() => commit(quickAdd(pad, i, 1))} aria-label={`${displayName(pad, i)} bir artır`}>
                  +
                </button>
              </div>
            </div>
          ) : (
            <button key={i} type="button" className={className} style={{ ...tint(i), cursor: 'pointer' }} onClick={() => onTile(i)}>
              {body}
            </button>
          );
        })}
      </div>

      <div className="tk-stack" style={{ marginTop: '0.35rem' }}>
        {variant === 'okey' ? (
          <p className="tk-title tk-note--center">Eli kim bitirdi? Taşına dokun.</p>
        ) : (
          <div className="tk-row">
            <button type="button" className="tk-btn tk-btn--main tk-btn--big" style={{ flex: '2 1 10rem' }} onClick={() => setSheet({ type: 'entry' })}>
              <Plus size={20} aria-hidden />
              {copy.add}
            </button>
            {variant === '101' ? (
              <button type="button" className="tk-btn tk-btn--big" style={{ flex: '1 1 7rem' }} onClick={() => setSheet({ type: 'penalty' })}>
                Ceza +101
              </button>
            ) : null}
          </div>
        )}
        <div className="tk-row">
          <button type="button" className="tk-btn tk-btn--wa tk-grow" onClick={() => setSheet({ type: 'share' })}>
            <MessageCircle size={18} aria-hidden />
            Skoru gruba at
          </button>
          {variant === '101' ? <InstallButton className="tk-btn tk-grow" /> : null}
          {pad.rounds.length ? (
            <button type="button" className="tk-btn tk-btn--quiet tk-grow" onClick={() => commit({ ...pad, phase: 'over' })}>
              <Flag size={17} aria-hidden />
              Oyunu bitir
            </button>
          ) : null}
        </div>
      </div>

      {table || <p className="tk-note tk-note--center">{copy.rule || (pad.low ? 'En düşük puan kazanır' : 'En yüksek puan kazanır')}.</p>}
      {sheets}
    </div>
  );
}

function LimitField({ pad, limits, onChange }) {
  return (
    <div>
      <span className="tk-label">Kaç el oynanacak?</span>
      <Segment label="El sayısı" value={pad.limit} onChange={onChange} options={limits.map((n) => ({ value: n, label: n || '∞' }))} />
    </div>
  );
}

function OrderField({ low, onChange }) {
  return (
    <div>
      <span className="tk-label">Kim kazanır?</span>
      <Segment
        label="Kazanma kuralı"
        value={low}
        onChange={onChange}
        options={[
          { value: false, label: 'En yüksek puan' },
          { value: true, label: 'En düşük puan' },
        ]}
      />
    </div>
  );
}

function Setup({ variant, pad, onChange, onStart }) {
  const spec = VARIANTS[variant];
  const set = (patch) => onChange({ ...pad, ...patch });
  return (
    <form
      className="tk-narrow tk-stack tk-stack--lg"
      onSubmit={(event) => {
        event.preventDefault();
        onStart();
      }}
    >
      {spec.teams ? (
        <Segment
          label="Oyun türü"
          value={pad.teams}
          onChange={(teams) => set({ teams, names: teams ? ['', ''] : ['', '', '', ''] })}
          options={[
            { value: false, label: 'Tekli' },
            { value: true, label: 'Eşli (2 takım)' },
          ]}
        />
      ) : null}
      <NameFields
        names={pad.names}
        min={spec.counts[0]}
        max={pad.teams ? 2 : spec.counts[1]}
        noun={pad.teams ? 'Takım' : 'Oyuncu'}
        onChange={(names) => set({ names })}
      />
      {spec.limits ? <LimitField pad={pad} limits={spec.limits} onChange={(limit) => set({ limit })} /> : null}
      {spec.start ? (
        <div>
          <span className="tk-label">Kaçtan başlıyorsunuz?</span>
          <div className="tk-row">
            <div className="tk-grow">
              <Segment label="Başlangıç puanı" value={pad.start} onChange={(start) => set({ start })} options={[20, 30, 40].map((n) => ({ value: n, label: n }))} />
            </div>
            <input
              className="tk-input tk-input--num"
              style={{ width: '5.5rem' }}
              inputMode="numeric"
              aria-label="Başka bir başlangıç puanı"
              value={pad.start || ''}
              onChange={(event) => set({ start: Math.max(0, cleanScore(event.target.value.replace(/\D/g, '').slice(0, 4))) })}
              onBlur={() => pad.start || set({ start: spec.start })}
            />
          </div>
        </div>
      ) : null}
      {spec.order ? <OrderField low={pad.low} onChange={(low) => set({ low })} /> : null}
      <button type="submit" className="tk-btn tk-btn--main tk-btn--big" disabled={Boolean(spec.start) && !pad.start}>
        Başla
      </button>
    </form>
  );
}

function SettingsSheet({ variant, pad, onSave, onNew, onClose }) {
  const spec = VARIANTS[variant];
  const [draft, setDraft] = useState(pad);
  // Oyun ortasında oyuncu silinmez; batak ve genel skorda yeni gelen sıfırdan girer
  const max = spec.order ? spec.counts[1] : pad.names.length;
  return (
    <Sheet
      title="Ayarlar"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="tk-btn tk-btn--quiet" onClick={onNew}>
            Yeni oyun
          </button>
          <button type="button" className="tk-btn tk-btn--main" onClick={() => onSave({ ...draft, wins: draft.names.map((_, i) => draft.wins[i] || 0) })}>
            Kaydet
          </button>
        </>
      }
    >
      <div className="tk-stack">
        <NameFields
          names={draft.names}
          min={pad.names.length}
          max={max}
          noun={pad.teams ? 'Takım' : 'Oyuncu'}
          onChange={(names) => setDraft({ ...draft, names })}
        />
        {spec.limits ? <LimitField pad={draft} limits={spec.limits} onChange={(limit) => setDraft({ ...draft, limit })} /> : null}
        {spec.order ? <OrderField low={draft.low} onChange={(low) => setDraft({ ...draft, low })} /> : null}
      </div>
    </Sheet>
  );
}
