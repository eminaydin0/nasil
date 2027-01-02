import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Settings2, Undo2 } from 'lucide-react';
import {
  VARIANTS, addRound, displayName, handCount, isFinished, leaderIndexes, newPad, okeyRound,
  quickAdd, ranking, rematch, removeRound, sanitizePad, totals, updateRound,
} from '../../../lib/scorepad';
import room from '../../dost-kazigi/DostKazigi.module.css';
import { ConfirmSheet, Sheet } from '../ui/kit';
import { useStored, useWakeLock } from '../ui/hooks';
import { clearHandOff, peekHandOff, rememberNames } from '../ui/roster';
import { padKey } from '../ui/saved';
import InstallButton from '../ui/InstallButton';
import ShareSheet from '../ui/ShareSheet';
import { minus } from './format';
import Keypad from './Keypad';
import Paper from './Paper';
import Result from './Result';
import Setup from './Setup';
import { NameLines, Rules } from './Slip';
import css from './Yazboz.module.css';

const COPY = {
  101: { tool: '101 Yazboz', path: '/araclar/101-yazboz', add: 'Eli yaz' },
  okey: { tool: 'Okey Sayacı', path: '/araclar/okey-sayaci', add: 'El bitti, kim bitirdi?' },
  batak: { tool: 'Batak & King Yazboz', path: '/araclar/batak-yazboz', add: 'Eli yaz' },
  skor: { tool: 'Skor Tablosu', path: '/araclar/skor-tablosu', add: 'Tur puanı yaz' },
};

function initPad(variant, raw) {
  const pad = sanitizePad(variant, raw);
  const names = variant === 'skor' ? peekHandOff() : null;
  if (!names) return pad;
  const list = names.slice(0, VARIANTS.skor.counts[1]).map((n) => n.slice(0, 20));
  return { ...newPad('skor'), phase: 'play', names: list, wins: list.map(() => 0) };
}

/** Oyun sürerken yazboz ekranı kaplar; arkadaki sayfa kaymasın. */
function useCover(active) {
  useEffect(() => {
    if (!active) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [active]);
}

export default function Scorepad({ variant }) {
  const spec = VARIANTS[variant];
  const copy = COPY[variant];
  const unit = variant === 'skor' ? 'Tur' : 'El';
  const [pad, setPad] = useStored(padKey(variant), (raw) => initPad(variant, raw));
  const [sheet, setSheet] = useState(null);
  const [draft, setDraft] = useState(null); // yazılan satır: { index, values, at, fresh }
  const [asking, setAsking] = useState(null); // 'finish' (okey: kim bitirdi) | 'penalty'
  const history = useRef([]);
  const [canUndo, setCanUndo] = useState(false);
  const close = () => setSheet(null);
  useWakeLock(pad.phase === 'play');
  useCover(pad.phase !== 'setup');

  const commit = (next) => {
    history.current = [...history.current.slice(-40), pad];
    setCanUndo(true);
    setPad(next);
    setDraft(null);
    setAsking(null);
  };
  const undo = () => {
    const previous = history.current.pop();
    if (previous) setPad(previous);
    setCanUndo(history.current.length > 0);
    setDraft(null);
    setAsking(null);
  };
  const reset = (next) => {
    history.current = [];
    setCanUndo(false);
    setDraft(null);
    setAsking(null);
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
  const winners = rank.filter((row) => leads.has(row.index)).map((row) => row.name);
  const progress = pad.limit && !over ? `${Math.min(hands + 1, pad.limit)}. el / ${pad.limit}` : `${hands} ${unit.toLocaleLowerCase('tr')}`;

  const shareData = {
    tool: copy.tool,
    path: copy.path,
    heading: !winners.length ? (over ? 'Berabere' : 'Oyun başladı') : `${winners.join(' ve ')} ${!over ? 'önde' : winners.length > 1 ? 'berabere' : 'kazandı'}`,
    sub: [`${hands} ${unit.toLocaleLowerCase('tr')} oynandı`, pad.low ? 'düşük puan kazanır' : null].filter(Boolean).join(' · '),
    rows: rank.map((row) => ({ name: row.name, value: minus(row.total), lead: leads.has(row.index), color: row.index })),
  };

  const presets =
    variant === '101'
      ? [
          { label: 'Bitti', value: -101 },
          { label: 'Okeyle bitti', value: -202 },
          { label: 'Açmadı', value: pad.teams ? 404 : 202 },
        ]
      : null;

  const write = () => setDraft({ index: null, values: pad.names.map(() => ''), at: 0, fresh: true });
  const edit = (index) => {
    setAsking(null);
    setDraft({ index, values: pad.rounds[index].s.map(String), at: 0, fresh: true });
  };
  const stopWriting = () => {
    setDraft(null);
    // Biten oyunun satırı düzeltilirken vazgeçildiyse sonuca dönülür
    if (isFinished(pad)) setPad({ ...pad, phase: 'over' });
  };
  const moveTo = (at) => setDraft((d) => ({ ...d, at, fresh: true }));
  const last = pad.names.length - 1;
  const fill = (value, advance) => setDraft((d) => ({ ...d, values: d.values.map((v, i) => (i === d.at ? value : v)), fresh: advance, at: advance ? Math.min(d.at + 1, last) : d.at }));
  const press = (key) => {
    const old = draft.values[draft.at];
    if (key === 'sign') fill(old.startsWith('-') ? old.slice(1) : `-${old}`, false);
    else if (key === 'back') fill(draft.fresh ? '' : old.slice(0, -1), false);
    else {
      const base = draft.fresh && old !== '-' ? '' : old;
      if (base.replace('-', '').length < 6) fill(`${base}${key}`.replace(/^(-?)0+(?=\d)/, '$1'), false);
    }
  };
  const written = draft?.values.some((v) => v !== '' && v !== '-');
  const save = () => {
    const values = draft.values.map((v) => Number(v) || 0);
    commit(draft.index === null ? addRound(pad, values) : updateRound(pad, draft.index, values));
  };

  const pick =
    asking === 'penalty'
      ? { label: '101 ceza yaz', text: '+101', onPick: (i) => commit(addRound(pad, pad.names.map((_, p) => (p === i ? 101 : 0)), { pen: true })) }
      : asking === 'finish'
        ? { label: 'eli bitirdi', text: 'Bitti', onPick: (index) => setSheet({ type: 'finish', index }) }
        : null;

  const controls = draft ? (
    <Keypad
      who={displayName(pad, draft.at)}
      next={draft.at < last ? displayName(pad, draft.at + 1) : null}
      presets={presets}
      value={draft.values[draft.at]}
      canSave={Boolean(written)}
      onKey={press}
      onPreset={(value) => fill(String(value), true)}
      onNext={() => moveTo(draft.at + 1)}
      onSave={save}
      onDelete={draft.index === null ? null : () => commit(removeRound(pad, draft.index))}
      onClose={stopWriting}
    />
  ) : asking ? (
    <div className={css.controls}>
      <p className={css.ask}>{asking === 'penalty' ? 'Ceza kime? Kâğıtta sütununa dokun.' : 'Eli kim bitirdi? Kâğıtta sütununa dokun.'}</p>
      <button type="button" className={room.secondary} onClick={() => setAsking(null)}>
        Vazgeç
      </button>
    </div>
  ) : (
    <div className={css.controls}>
      <button type="button" className={room.primary} onClick={variant === 'okey' ? () => setAsking('finish') : write}>
        {copy.add}
      </button>
      {variant === '101' ? (
        <button type="button" className={room.secondary} onClick={() => setAsking('penalty')}>
          Ceza yaz
        </button>
      ) : null}
      <button type="button" className={room.secondary} onClick={() => setSheet({ type: 'share' })}>
        Gruba at
      </button>
      {pad.rounds.length ? (
        <button type="button" className={room.secondary} onClick={() => commit({ ...pad, phase: 'over' })}>
          Bitir
        </button>
      ) : null}
    </div>
  );

  return (
    <div className={`${room.room} ${css.room}`}>
      <div className={room.bar}>
        <Link to="/araclar" className={room.icon} aria-label="Bütün araçlar. Yazboz kayıtlı kalır">
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <p className={css.title}>
          <b>{copy.tool}</b>
          <span>{progress}</span>
        </p>
        <button type="button" className={room.icon} onClick={undo} disabled={!canUndo} aria-label="Son işlemi geri al">
          <Undo2 size={20} aria-hidden />
        </button>
        <button type="button" className={room.icon} onClick={() => setSheet({ type: 'settings' })} aria-label="Ayarlar">
          <Settings2 size={20} aria-hidden />
        </button>
      </div>

      <div className={css.hall} data-over={over || undefined}>
        <div className={css.felt}>
          {over ? (
            <Result
              pad={pad}
              rank={rank}
              leads={leads}
              sums={sums}
              unit={unit}
              hands={hands}
              install={variant === '101'}
              onShare={() => setSheet({ type: 'share' })}
              onRematch={() => reset(rematch(pad))}
              onFix={() => {
                setPad({ ...pad, phase: 'play' });
                edit(pad.rounds.length - 1);
              }}
              onContinue={() => setPad({ ...pad, phase: 'play', limit: 0 })}
              onNew={() => setSheet({ type: 'new' })}
            />
          ) : (
            <Paper
              pad={pad}
              sums={sums}
              leads={leads}
              unit={unit}
              draft={draft}
              pick={pick}
              onCell={moveTo}
              onRow={draft || asking ? null : edit}
              onQuick={spec.quick && !draft ? (i, delta) => commit(quickAdd(pad, i, delta)) : null}
            />
          )}
        </div>
        {over ? null : controls}
      </div>

      {sheet?.type === 'finish' ? (
        <Sheet title={`${displayName(pad, sheet.index)} nasıl bitirdi?`} onClose={close}>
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
                {label}, diğerleri −{drop}
              </button>
            ))}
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
    </div>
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
        <div className={`${css.paper} ${css.slip}`}>
          <NameLines names={draft.names} min={pad.names.length} max={max} noun={pad.teams ? 'Takım' : 'Oyuncu'} onChange={(names) => setDraft({ ...draft, names })} />
          <Rules running variant={variant} pad={draft} onChange={(patch) => setDraft({ ...draft, ...patch })} />
        </div>
        {variant === '101' ? <InstallButton className="tk-btn tk-btn--quiet" /> : null}
      </div>
    </Sheet>
  );
}
