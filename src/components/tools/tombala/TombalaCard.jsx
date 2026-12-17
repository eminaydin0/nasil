/**
 * Tek tombala kartı: 3×9 ızgara. onToggle verilirse hücreler dokunulabilir olur.
 */
export default function TombalaCard({ card, marked, last, onToggle, label, variant = 'screen' }) {
  const markedSet = marked instanceof Set ? marked : new Set(marked || []);
  const interactive = typeof onToggle === 'function';

  return (
    <div className={`tombala-card tombala-card--${variant}`}>
      {label ? <p className="tombala-card-label">{label}</p> : null}
      <div className="tombala-card-grid" role={interactive ? 'grid' : 'table'}>
        {card.rows.map((row, rowIndex) => (
          <div className="tombala-card-row" role="row" key={rowIndex}>
            {row.map((value, colIndex) => {
              if (value === null) {
                return <span key={colIndex} className="tombala-cell tombala-cell--empty" role="cell" aria-hidden />;
              }
              const isMarked = markedSet.has(value);
              if (!interactive) {
                return (
                  <span
                    key={colIndex}
                    className={`tombala-cell${isMarked ? ' tombala-cell--marked' : ''}${value === last ? ' tombala-cell--last' : ''}`}
                    role="cell"
                  >
                    {value}
                    {isMarked ? <span className="sr-only"> çıktı</span> : null}
                  </span>
                );
              }
              return (
                <button
                  key={colIndex}
                  type="button"
                  role="gridcell"
                  className={`tombala-cell tombala-cell--tap${isMarked ? ' tombala-cell--marked' : ''}`}
                  aria-pressed={isMarked}
                  aria-label={`${value}${isMarked ? ', işaretli' : ''}`}
                  onClick={() => onToggle(value)}
                >
                  {value}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
