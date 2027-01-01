import { teamOf } from '../../lib/batak/engine';
import { SUIT_NAMES } from '../../lib/batak/text';
import type { View } from '../../lib/batak/types';
import { SuitMark } from '../dost-kazigi/PlayingCard';
import own from './Batak.module.css';

/** Üst şerit: kaçıncı tur, kendi puanın ve koz. */
export default function Status({ view: { round, rounds, totals, me, trump } }: { view: View }) {
  return (
    <span className={own.status}>
      <span>
        Tur {round}/{rounds}
      </span>
      <span>{totals[teamOf(me, totals.length)]} puan</span>
      {trump ? (
        <b className={own.chip} data-suit={trump}>
          <SuitMark suit={trump} />
          <span>{SUIT_NAMES[trump]}</span>
        </b>
      ) : null}
    </span>
  );
}
