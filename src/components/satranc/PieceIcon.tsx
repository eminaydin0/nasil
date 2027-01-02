import type { Color, PieceSymbol } from '../../lib/satranc/types';

/**
 * Klasik satranç simgeleri; iki boyutlu tahta, oyuncu şeritleri ve kurallar kullanır.
 * Öncelik ayırt edilmek: her taşın tek bir belirgin işareti var (haç, sivri taç, mazgal, yarık, at başı, top).
 * body: dolu gövde, line: gövdenin üstündeki çizgiler.
 */
const SHAPES: Record<PieceSymbol, { body: string; line: string }> = {
  p: {
    body: 'M50 20a15 15 0 0 1 10 26.200h5a3 3 0 0 1 0 8h-5.500C61 66 66 71 74 78q3 3 3 10H23q0-7 3-10c8-7 13-12 14.5-23.800H35a3 3 0 0 1 0-8h5A15 15 0 0 1 50 20Z',
    line: 'M29 79h42',
  },
  r: {
    body: 'M21 14h14v9h8v-9h14v9h8v-9h14v23l-9 8v25l8 7v11H22V77l8-7V45l-9-8Z',
    line: 'M25 36h50M31 46h38M31 69h38M25 78h50',
  },
  n: {
    body: 'M28 88c-1-17 6-25 15-34 2-2 3-4 3-7-5 5-10 6-14 9-3 2-4 7-9 7-4 0-4-2-6-3-4-1-6-5-5-9 1-5 8-14 10-20 2-5 5-9 9-12l0-11 10 8 5-10 6 11c20 3 32 24 31 71Z',
    line: 'M60 24c13 8 18 29 17 55M21 52l4-3',
  },
  b: {
    body: 'M50 6a7 7 0 0 1 4.5 12.300C66 27 72 37 69 49q-2 7-8 11h5v9h-6q3 6 11 7 9 1 9 12H20q0-11 9-12 8-1 11-7h-6v-9h5q-6-4-8-11c-3-12 3-22 14.5-30.700A7 7 0 0 1 50 6Z',
    line: 'M50 31v20M41 40h18M37 60h26M38 69h24',
  },
  q: {
    body: 'M50 7a6 6 0 0 1 3 11.200l6 25 9-23.500a6 6 0 1 1 6 1.500l-2 27 13-18a6 6 0 1 1 5 3L79 66l-2 10q3 3 3 12H20q0-9 3-12l-2-10L10 33.200a6 6 0 1 1 5-3l13 18-2-27a6 6 0 1 1 6-1.500l9 23.5 6-25A6 6 0 0 1 50 7Z',
    line: 'M22 66q28-9 56 0M24 77q26-7 52 0',
  },
  k: {
    body: 'M45.5 3h9v7h8v9h-8v10c7-4 15-5 22-3 11 3 16 13 12 23-2 6-8 11-11 17v10q3 3 3 12H19.500q0-9 3-12V66c-3-6-9-11-11-17-4-10 1-20 12-23 7-2 15-1 22 3V19h-8v-9h8Z',
    line: 'M50 32v30M23 66q27-9 54 0M24 77q26-7 52 0',
  },
};

type Props = { type: PieceSymbol; color: Color; className?: string };

export default function PieceIcon({ type, color, className }: Props) {
  const { body, line } = SHAPES[type];
  const white = color === 'w';
  return (
    <svg viewBox="0 0 100 94" className={className} aria-hidden>
      {/* Koyu taşın ince açık çevresi koyu zeminde de görünmesini sağlar */}
      <path d={body} fill="none" stroke={white ? '#1b110b' : '#f3dfbd'} strokeWidth={white ? 7 : 6} strokeLinejoin="round" />
      <path d={body} fill={white ? '#fffaf0' : '#2a1d17'} stroke={white ? 'none' : '#1b110b'} strokeWidth="2" strokeLinejoin="round" />
      <path d={line} fill="none" stroke={white ? '#1b110b' : '#f3dfbd'} strokeWidth="3.6" strokeLinecap="round" />
      {type === 'n' ? <circle cx="35" cy="33" r="3.8" fill={white ? '#1b110b' : '#f3dfbd'} /> : null}
    </svg>
  );
}
