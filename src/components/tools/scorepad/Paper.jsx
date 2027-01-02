import { useEffect, useRef } from 'react';
import { displayName, isOut } from '../../../lib/scorepad';
import { minus, signed } from './format';
import { Circle } from './Slip';
import css from './Yazboz.module.css';

const BLANKS = 8; // el sınırı yoksa kâğıtta en az bu kadar satır durur

/**
 * Yazbozun kâğıdı: üstte adlar ve toplamlar, altında el el puanlar.
 * draft: yazılan satır { index, values, at }; index boşsa yeni el. pick: sütun seçtiren soru { label, text, onPick }.
 */
export default function Paper({ pad, sums, leads, unit, draft, pick, onCell, onRow, onQuick }) {
  const active = useRef(null);
  const end = useRef(null);
  const nos = pad.rounds.map((round, i) => (round.pen ? null : pad.rounds.slice(0, i + 1).filter((r) => !r.pen).length));
  const next = nos.filter(Boolean).length + 1;
  const writing = draft && draft.index === null;
  const blanks = Math.max(0, (pad.limit || BLANKS) - (next - 1) - (writing ? 1 : 0));

  useEffect(() => {
    (active.current ?? end.current)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [draft?.index, draft?.at, draft === null, pick, pad.rounds.length]); // eslint-disable-line react-hooks/exhaustive-deps -- yalnız yazılan yer değişince kayar

  const draftCells = () =>
    draft.values.map((value, i) => (
      <td key={i} className={i === draft.at ? css.at : undefined}>
        <button type="button" ref={i === draft.at ? active : null} aria-pressed={i === draft.at} aria-label={`${displayName(pad, i)}: ${value || 'boş'}`} onClick={() => onCell(i)}>
          {value.startsWith('-') ? `−${value.slice(1)}` : value || (i === draft.at ? '' : '·')}
        </button>
      </td>
    ));

  return (
    <div className={`${css.paper} ${css.sheet}`} style={{ '--n': pad.names.length, '--min': onQuick ? '98px' : '70px' }}>
      <table>
        <thead>
          <tr>
            <th scope="col">{unit}</th>
            {pad.names.map((_, i) => {
              const out = isOut(pad, sums[i]);
              return (
                <th key={i} scope="col" className={out ? css.out : undefined}>
                  <span className={css.name}>{displayName(pad, i)}</span>
                  <span className={css.total} data-long={String(sums[i]).length > 4 || undefined}>
                    {leads.has(i) ? <Circle /> : null}
                    {minus(sums[i])}
                  </span>
                  <small>{out ? 'Çıktı' : leads.has(i) ? 'Önde' : pad.wins[i] ? `${pad.wins[i]} oyun aldı` : ''}</small>
                  {onQuick ? (
                    <span className={css.quick}>
                      <button type="button" onClick={() => onQuick(i, -1)} aria-label={`${displayName(pad, i)} bir azalt`}>
                        −
                      </button>
                      <button type="button" onClick={() => onQuick(i, 1)} aria-label={`${displayName(pad, i)} bir artır`}>
                        +
                      </button>
                    </span>
                  ) : null}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {pad.rounds.map((round, index) =>
            draft?.index === index ? (
              <tr key={index} className={css.writing}>
                <th scope="row">{nos[index] ?? 'C'}</th>
                {draftCells()}
              </tr>
            ) : (
              <tr key={index} className={round.pen ? css.pen : undefined} onClick={onRow ? () => onRow(index) : undefined} ref={index === pad.rounds.length - 1 ? end : null}>
                <th scope="row">
                  <button type="button" disabled={!onRow} aria-label={`${round.pen ? 'Ceza' : `${nos[index]}. ${unit.toLocaleLowerCase('tr')}`}: düzelt`}>
                    {nos[index] ?? 'C'}
                  </button>
                </th>
                {round.s.map((value, i) => (
                  <td key={i} className={pad.low && value < 0 ? css.good : undefined}>
                    {value === 0 && (round.pen || pad.start) ? '·' : pad.start || round.q || round.pen ? signed(value) : minus(value)}
                  </td>
                ))}
              </tr>
            )
          )}
          {writing ? (
            <tr className={css.writing}>
              <th scope="row">{next}</th>
              {draftCells()}
            </tr>
          ) : null}
          {pick ? (
            <tr className={css.picking}>
              <th scope="row">?</th>
              {pad.names.map((_, i) => (
                <td key={i}>
                  {isOut(pad, sums[i]) ? null : (
                    <button type="button" ref={i === 0 ? active : null} aria-label={`${displayName(pad, i)}: ${pick.label}`} onClick={() => pick.onPick(i)}>
                      {pick.text}
                    </button>
                  )}
                </td>
              ))}
            </tr>
          ) : null}
          {Array.from({ length: Math.max(0, blanks - (pick ? 1 : 0)) }, (_, i) => (
            <tr key={`b${i}`} className={css.blank} aria-hidden>
              <th>{pad.limit ? next + (writing ? 1 : 0) + i : ''}</th>
              {pad.names.map((__, p) => (
                <td key={p} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
