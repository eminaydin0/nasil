/**
 * Oyun detay sayfasında tüm bölümlerin ortak başlığı.
 */
export default function SectionHead({ icon: Icon, title, subtitle, id, className = '' }) {
  return (
    <header className={`gd-section-head ${className}`}>
      {Icon && (
        <span className="gd-section-icon" aria-hidden="true">
          <Icon size={18} />
        </span>
      )}
      <div className="min-w-0">
        <h2 id={id} className="gd-section-title">{title}</h2>
        {subtitle ? <p className="gd-section-sub">{subtitle}</p> : null}
      </div>
    </header>
  );
}
