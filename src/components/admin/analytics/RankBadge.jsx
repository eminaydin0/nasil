/** Sıra numarası: ilk üç turuncu, diğerleri sade gri. */
export default function RankBadge({ rank, size = 'md' }) {
  const podium = rank <= 3;
  const dims = size === 'lg' ? 'h-8 min-w-8 text-sm' : size === 'sm' ? 'h-5 min-w-5 text-[11px]' : 'h-6 min-w-6 text-xs';

  return (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-md px-1 font-bold tabular-nums ${dims} ${
        podium ? 'bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-200' : 'text-warm-500'
      }`}
    >
      {rank}
    </span>
  );
}
