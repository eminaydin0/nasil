import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronsRight, Crown, LoaderCircle } from 'lucide-react';
import { playerTotal } from '../../../lib/isimSehirHayvan';
import { answerState, laughCount, rejectKey, roundScores, seatName, topLaugh } from '../../../lib/ishGame';
import { playBeeps } from '../party/useCountdown';
import { tint } from '../ui/tint';
import { Verdict } from './IshViews';

const STAGGER = 320; // kartlar arası ms
const KIND_LABEL = { unique: 'Tek', shared: 'Aynı', empty: 'Boş', invalid: 'Geçersiz' };
const BASE = { unique: 10, shared: 5, empty: 0, invalid: 0 };

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Sayı yukarı sayarak gelir (ör. tur puanı). */
function useCountUp(value, { delay = 0, duration = 900 } = {}) {
  const [shown, setShown] = useState(reduced() ? value : 0);
  const from = useRef(0);
  useEffect(() => {
    if (reduced()) {
      from.current = value;
      return undefined;
    }
    let raf = 0;
    const start = from.current;
    const timer = window.setTimeout(() => {
      const t0 = performance.now();
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / duration);
        const eased = 1 - (1 - k) ** 3;
        setShown(Math.round(start + (value - start) * eased));
        if (k < 1) raf = requestAnimationFrame(tick);
        else from.current = value;
      };
      raf = requestAnimationFrame(tick);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [value, delay, duration]);
  return reduced() ? value : shown;
}

/** Adım değişince kartların düşme anına denk gelen kısa "tık" sesleri. */
function useRevealSounds(step, points) {
  const key = `${step}`;
  const last = useRef(null);
  useEffect(() => {
    if (last.current === key || reduced()) return undefined;
    last.current = key;
    const timers = points.map((p, i) =>
      window.setTimeout(() => playBeeps(p >= 20 ? [[784, 70], [1175, 160]] : p > 0 ? [[660, 60]] : [[330, 70]]), i * STAGGER + 380)
    );
    return () => timers.forEach(window.clearTimeout);
  }, [key, points]);
}

/** 1) Süre bitti: kimin cevabı geldi, kelimeler kontrol ediliyor. */
export function AnswersIn({ table, waiting, offline, host, onStart }) {
  const arrived = table.players.filter((p) => table.answers[p.id]).length;
  const all = arrived === table.players.length;
  const ready = all && !waiting;
  return (
    <div className="ish-in">
      <div className={`ish-in-badge${ready ? ' is-done' : ''}`} aria-hidden>
        <svg viewBox="0 0 52 52">
          <circle cx="26" cy="26" r="24" />
        </svg>
        <span className="ish-in-letter">{table.letter}</span>
        {ready ? (
          <span className="ish-in-tick">
            <Check size={20} strokeWidth={3} />
          </span>
        ) : null}
      </div>
      <h2 className="ish-in-title">{all ? 'Cevaplar alındı' : 'Cevaplar toplanıyor'}</h2>
      <p className="ish-in-sub" role="status">
        {!all
          ? `${arrived}/${table.players.length} kişinin cevabı geldi`
          : waiting
            ? `${waiting} kelime kontrol ediliyor…`
            : offline
              ? 'Kelime kontrolüne ulaşılamadı; harfe uyanlar sayılır'
              : 'Kelimeler kontrol edildi, sonuçlar geliyor'}
      </p>
      <ul className="ish-in-list">
        {table.players.map((p, i) => {
          const got = Boolean(table.answers[p.id]);
          return (
            <li key={p.id} style={{ ...tint(i), '--i': i }} className={got ? 'is-got' : ''}>
              <span className="ish-avatar">{seatName(p, i).slice(0, 1).toLocaleUpperCase('tr-TR')}</span>
              <span className="ish-in-name">{seatName(p, i)}</span>
              {got ? <Check size={18} aria-label="Cevabı geldi" /> : <LoaderCircle size={18} className="tk-spin" aria-label="Bekleniyor" />}
            </li>
          );
        })}
      </ul>
      {host ? (
        <button type="button" className={`tk-btn tk-btn--big tk-btn--block${ready ? ' tk-btn--main' : ''}`} onClick={onStart}>
          {ready ? 'Sonuçları göster' : 'Beklemeden göster'}
          <ArrowRight size={19} aria-hidden />
        </button>
      ) : (
        <p className="tk-note tk-note--center">Masayı kuran sonuçları açınca burada görünecek.</p>
      )}
    </div>
  );
}

function Points({ value, kind, i }) {
  const bonus = value - BASE[kind];
  // İlk açılışta sırayla gelir; hakem kararı değiştirince gecikmeden yeniden patlar
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(true), i * STAGGER + 900);
    return () => window.clearTimeout(timer);
  }, [i]);
  return (
    <span className={`ish-pts-wrap${settled ? ' is-settled' : ''}`} style={{ '--i': i }}>
      <span key={value} className={`ish-pts ish-pts--${value >= 20 ? 'big' : value >= 10 ? 'good' : value > 0 ? 'mid' : 'zero'}`}>
        {value}
      </span>
      <small className="ish-kind">
        {KIND_LABEL[kind]}
        {bonus > 0 ? <b> +{bonus}</b> : null}
      </small>
    </span>
  );
}

/** 😂 butonu: başkasının cevabında basılır; kendi cevabında yalnız sayı görünür. */
function Laugh({ table, player, step, me, onLaugh }) {
  const n = laughCount(table, player.id, step);
  if (!onLaugh || player.id === me) {
    return n ? (
      <span className="ish-laugh is-static" aria-label={`${n} kişi güldü`}>
        <span aria-hidden>😂</span>
        <b>{n}</b>
      </span>
    ) : null;
  }
  const on = Boolean(table.laughs?.[rejectKey(player.id, step)]?.includes(me));
  return (
    <button
      type="button"
      className={`ish-laugh${on ? ' is-on' : ''}`}
      aria-pressed={on}
      aria-label={`Bu cevaba güldüm${n ? ` (${n} kişi güldü)` : ''}`}
      onClick={() => onLaugh(player.id, step, !on)}
    >
      <span aria-hidden>😂</span>
      {n ? <b>{n}</b> : null}
    </button>
  );
}

/**
 * 2) Tek kategori: herkesin cevabı sırayla düşer, puanlar patlar. Hakem (masayı kuran) cevaba dokunup kararı değiştirir.
 * onLaugh verilirse herkes başkasının cevabına 😂 basabilir; en çok güldüren "gecenin cevabı" olur.
 */
export function CategoryReveal({ table, step, onToggle, me, onLaugh }) {
  const scores = roundScores(table);
  const category = table.categories[step];
  const points = table.players.map((p) => scores[p.id].points[step]);
  useRevealSounds(step, points);
  const best = Math.max(...points);
  return (
    <section className="ish-cat" key={step} aria-live="polite">
      <header className="ish-cat-head">
        <span className="ish-cat-step">
          {step + 1}/{table.categories.length}
        </span>
        <h2>{category}</h2>
        <span className="tk-tile ish-cat-letter">{table.letter}</span>
      </header>
      <ul className="ish-cards">
        {table.players.map((player, i) => {
          const answer = table.answers[player.id]?.[step] || '';
          const state = answerState(table, player.id, step);
          const kind = scores[player.id].kinds[step];
          const value = points[i];
          const body = (
            <>
              <span className={`ish-answer${answer ? '' : ' is-empty'}${answer && !state.counts ? ' is-out' : ''}`}>{answer || 'boş'}</span>
              {answer ? <Verdict state={state} /> : null}
            </>
          );
          return (
            <li key={player.id} className={`ish-card${value === best && best >= 15 ? ' is-top' : ''}`} style={{ ...tint(i), '--i': i }}>
              <span className="ish-card-who">
                <span className="ish-avatar">{seatName(player, i).slice(0, 1).toLocaleUpperCase('tr-TR')}</span>
                <span className="ish-card-name">{seatName(player, i)}</span>
                {answer ? <Laugh table={table} player={player} step={step} me={me} onLaugh={onLaugh} /> : null}
              </span>
              {answer && onToggle ? (
                <button
                  type="button"
                  className="ish-card-body"
                  onClick={() => onToggle(player.id, step)}
                  aria-label={`${answer}: ${state.counts ? 'sayılıyor, silmek için dokun' : 'sayılmıyor, kabul etmek için dokun'}`}
                >
                  {body}
                </button>
              ) : (
                <span className="ish-card-body">{body}</span>
              )}
              <Points value={value} kind={kind} i={i} />
            </li>
          );
        })}
      </ul>
      {onLaugh && step === 0 && table.round <= 2 ? <p className="tk-note tk-note--center ish-laugh-hint">Güldüren cevaba 😂 bas. En çok güldüren gecenin cevabı olur.</p> : null}
    </section>
  );
}

/** 3) Tur özeti: kim kaç aldı, genel toplam nereye geldi. */
export function RoundSummary({ table }) {
  const scores = roundScores(table);
  const rows = table.players
    .map((p, i) => ({ p, i, round: scores[p.id].total, before: playerTotal(table.rounds, p.id) }))
    .sort((a, b) => b.round - a.round || b.before - a.before);
  const top = Math.max(1, ...rows.map((r) => r.round));
  const funny = topLaugh(table);
  return (
    <section className="ish-sum">
      <header className="ish-cat-head">
        <span className="ish-cat-step">Tur özeti</span>
        <h2>{table.letter} harfi</h2>
        <span className="tk-tile ish-cat-letter">{table.letter}</span>
      </header>
      <ol className="ish-sum-list">
        {rows.map((row, rank) => (
          <SummaryRow key={row.p.id} row={row} rank={rank} top={top} table={table} scores={scores} />
        ))}
      </ol>
      {funny ? (
        <p className="ish-funny-line">
          <span aria-hidden>😂</span> Turun cevabı: <b>“{funny.answer}”</b> · {funny.who}, {funny.cat}
        </p>
      ) : null}
    </section>
  );
}

function SummaryRow({ row, rank, top, table, scores }) {
  const delay = rank * 220 + 250;
  const round = useCountUp(row.round, { delay });
  const total = useCountUp(row.before + row.round, { delay: delay + 500 });
  return (
    <li className="ish-sum-row" style={{ ...tint(row.i), '--i': rank, '--w': row.round / top }}>
      <span className={`ish-rank${rank === 0 ? ' is-first' : ''}`}>{rank === 0 ? <Crown size={16} aria-label="Turun birincisi" /> : rank + 1}</span>
      <span className="ish-sum-main">
        <span className="ish-sum-name">{seatName(row.p, row.i)}</span>
        <span className="ish-sum-bar" aria-hidden>
          <i />
        </span>
        <span className="ish-sum-chips">
          {table.categories.map((c, n) => (
            <span key={c} title={c} className={`ish-chip ish-chip--${scores[row.p.id].kinds[n]}`}>
              {scores[row.p.id].points[n]}
            </span>
          ))}
        </span>
      </span>
      <span className="ish-sum-score">
        <strong>+{round}</strong>
        <small>toplam {total}</small>
      </span>
    </li>
  );
}

/** Adım çubuğu: masayı kuran ileri/geri alır, misafir yalnız izler. */
export function RevealNav({ table, step, host, onStep, onFinish }) {
  const count = table.categories.length;
  const last = step >= count;
  return (
    <div className="ish-nav">
      <div className="ish-dots" aria-hidden>
        {table.categories.map((c, n) => (
          <i key={c} className={n < step ? 'is-past' : n === step ? 'is-now' : ''} />
        ))}
        <i className={last ? 'is-now' : ''} />
      </div>
      {host ? (
        <div className="ish-nav-row">
          <button type="button" className="tk-iconbtn" onClick={() => onStep(step - 1)} disabled={step <= 0} aria-label="Önceki">
            <ArrowLeft size={19} aria-hidden />
          </button>
          {last ? (
            <button type="button" className="tk-btn tk-btn--main tk-btn--big tk-grow" onClick={onFinish}>
              Puanları tabloya yaz
            </button>
          ) : (
            <button type="button" className="tk-btn tk-btn--main tk-btn--big tk-grow" onClick={() => onStep(step + 1)}>
              {step + 1 < count ? `Sıradaki: ${table.categories[step + 1]}` : 'Tur özeti'}
              <ArrowRight size={19} aria-hidden />
            </button>
          )}
          {!last ? (
            <button type="button" className="tk-iconbtn" onClick={() => onStep(count)} aria-label="Hepsini atla, özete geç" title="Özete atla">
              <ChevronsRight size={19} aria-hidden />
            </button>
          ) : null}
        </div>
      ) : (
        <p className="tk-note tk-note--center">Masayı kuran sıradakine geçince burası da değişir.</p>
      )}
    </div>
  );
}
