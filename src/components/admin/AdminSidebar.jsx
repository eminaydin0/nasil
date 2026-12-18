import { Link, NavLink } from 'react-router-dom';
import { ExternalLink, LogOut, X, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { NAV_GROUPS } from './adminNav';

const LOGO_URL = '/icon-192.png';
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');

function adminName() {
  try {
    const raw = localStorage.getItem('adminData') || sessionStorage.getItem('adminData');
    const data = raw ? JSON.parse(raw) : null;
    return data?.username || data?.name || 'Admin';
  } catch {
    return 'Admin';
  }
}

function AdminSidebar({
  activeTab,
  isOpen = false,
  onClose,
  onLogout,
  onSearch,
  badges = {},
  gameCount = 0,
  collapsed = false,
  onToggleCollapse,
}) {
  const name = adminName();
  const item = (extra = '') =>
    `group relative flex w-full items-center rounded-lg text-[13px] transition-colors ${
      collapsed ? 'h-9 justify-center' : 'h-8 gap-2.5 px-2.5'
    } ${extra}`;

  return (
    <>
      {isOpen && (
        <button
          type="button"
          aria-label="Menüyü kapat"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-charcoal-950/40 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        className={`admin-sidebar fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-warm-200/80 bg-white transition-[width,transform] duration-200 lg:sticky lg:top-0 lg:z-10 lg:h-screen lg:translate-x-0 ${
          collapsed ? 'admin-sidebar--collapsed lg:w-[4.25rem]' : 'lg:w-60'
        } ${isOpen ? 'translate-x-0 shadow-soft-xl' : '-translate-x-full'}`}
      >
        {/* Marka */}
        <div className={`flex h-14 shrink-0 items-center ${collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3.5'}`}>
          <Link to="/admin-panel/dashboard" onClick={onClose} className="flex min-w-0 items-center gap-2.5" title="Kuralı Ne? — Yönetim">
            <img src={LOGO_URL} alt="" width="32" height="32" className="h-8 w-8 shrink-0 rounded-lg bg-charcoal-900 object-cover" />
            {!collapsed && (
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-extrabold tracking-tight text-charcoal-900">Kuralı Ne?</span>
                <span className="block text-[11px] font-medium text-warm-500">Yönetim paneli</span>
              </span>
            )}
          </Link>
          {!collapsed && onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Menüyü daralt"
              aria-label="Menüyü daralt"
              className="hidden h-8 w-8 place-items-center rounded-lg text-warm-400 hover:bg-warm-100 hover:text-charcoal-900 lg:grid"
            >
              <PanelLeftClose size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Menüyü kapat"
            className="grid h-8 w-8 place-items-center rounded-lg text-warm-400 hover:bg-warm-100 hover:text-charcoal-900 lg:hidden"
          >
            <X size={17} />
          </button>
        </div>

        {/* Arama */}
        <div className={collapsed ? 'px-2 pb-2' : 'px-3 pb-2'}>
          <button
            type="button"
            onClick={() => {
              onClose?.();
              onSearch?.();
            }}
            title="Ara veya sayfaya git"
            className={`flex h-9 w-full items-center rounded-lg border border-warm-200 bg-[#faf9f7] text-[13px] text-warm-500 transition-colors hover:border-warm-300 hover:text-charcoal-900 ${
              collapsed ? 'justify-center' : 'gap-2 px-2.5'
            }`}
          >
            <Search size={15} className="shrink-0" />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">Ara, git…</span>
                <kbd className="rounded border border-warm-200 bg-white px-1 text-[10px] font-semibold">{IS_MAC ? '⌘K' : 'Ctrl K'}</kbd>
              </>
            )}
          </button>
        </div>

        {/* Menü */}
        <nav className={`flex-1 space-y-3 overflow-y-auto pb-3 pt-1 ${collapsed ? 'px-2' : 'px-3'}`}>
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {collapsed ? (
                <div className="mx-auto mb-1.5 mt-1 h-px w-6 bg-warm-200" aria-hidden />
              ) : (
                <div className="mb-1 px-2.5 text-[11px] font-semibold text-warm-400">{group.label}</div>
              )}
              <div className="space-y-px">
                {group.items.map((nav) => {
                  const Icon = nav.icon;
                  const active = activeTab === nav.id;
                  const badge = badges[nav.id];
                  const count = nav.id === 'games' && gameCount > 0 ? gameCount : null;
                  return (
                    <NavLink
                      key={nav.id}
                      to={`/admin-panel/${nav.id}`}
                      title={collapsed ? nav.label : nav.hint}
                      onClick={() => onClose?.()}
                      className={item(
                        active
                          ? 'bg-orange-50 font-semibold text-orange-700'
                          : 'font-medium text-warm-700 hover:bg-warm-100 hover:text-charcoal-900'
                      )}
                    >
                      {active && !collapsed && <span className="absolute -left-3 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-orange-500" aria-hidden />}
                      <Icon size={16} className={`shrink-0 ${active ? 'text-orange-600' : 'text-warm-400 group-hover:text-warm-600'}`} />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{nav.label}</span>
                          {badge > 0 ? (
                            <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-orange-500 px-1.5 text-[10px] font-bold text-white tabular-nums">
                              {badge > 99 ? '99+' : badge}
                            </span>
                          ) : count ? (
                            <span className="text-[11px] font-medium text-warm-400 tabular-nums">{count}</span>
                          ) : null}
                        </>
                      )}
                      {collapsed && badge > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-orange-500 ring-2 ring-white" />}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Alt: kullanıcı */}
        <div className={`shrink-0 border-t border-warm-200/80 ${collapsed ? 'space-y-1 p-2' : 'p-3'}`}>
          {collapsed ? (
            <>
              {onToggleCollapse && (
                <button type="button" onClick={onToggleCollapse} title="Menüyü genişlet" aria-label="Menüyü genişlet" className={item('text-warm-500 hover:bg-warm-100 hover:text-charcoal-900')}>
                  <PanelLeftOpen size={16} />
                </button>
              )}
              <a href="/" target="_blank" rel="noopener noreferrer" title="Siteyi aç" className={item('text-warm-500 hover:bg-warm-100 hover:text-charcoal-900')}>
                <ExternalLink size={16} />
              </a>
              <button type="button" onClick={onLogout} title="Çıkış yap" className={item('text-rose-500 hover:bg-rose-50')}>
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-charcoal-900 text-xs font-bold uppercase text-white">
                {name.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[13px] font-semibold text-charcoal-900">{name}</span>
                <a href="/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] text-warm-500 hover:text-orange-600">
                  Siteyi aç <ExternalLink size={10} />
                </a>
              </span>
              <button
                type="button"
                onClick={onLogout}
                title="Çıkış yap"
                aria-label="Çıkış yap"
                className="grid h-8 w-8 place-items-center rounded-lg text-warm-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <LogOut size={16} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
