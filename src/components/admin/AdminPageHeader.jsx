/**
 * Admin sekme başlığı — Topbar ile çift H2 oluşmasını önler;
 * açıklama + aksiyon alanı standartlaştırır.
 */
function AdminPageHeader({ description, actions, stats }) {
  return (
    <div className="admin-page-header mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        {description && (
          <p className="max-w-2xl text-[13px] leading-relaxed text-warm-500">{description}</p>
        )}
        {stats && (
          <div className="mt-2 flex flex-wrap gap-1.5">{stats}</div>
        )}
      </div>
      {actions && (
        <div className="admin-page-actions flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}

export default AdminPageHeader;
