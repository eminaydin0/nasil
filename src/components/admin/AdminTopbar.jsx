import { Menu, Bell, ExternalLink, Search, Plus, ChevronDown, CheckCircle2 } from 'lucide-react';
import { Dropdown, DropdownItem, DropdownSeparator } from '../ui';
import { ADMIN_NAV_ITEMS, QUICK_ACTIONS, pendingItems } from './adminNav';

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');
const CREATE_ACTIONS = QUICK_ACTIONS.filter((a) => a.id.startsWith('new-') || a.id === 'add-words');

function AdminTopbar({ activeTab, onMenuClick, onSearch, onAction, onGo, pending }) {
  const current = ADMIN_NAV_ITEMS.find((i) => i.id === activeTab) || ADMIN_NAV_ITEMS[0];
  const items = pendingItems(pending);
  const total = items.reduce((sum, i) => sum + i.count, 0);

  return (
    <header className="admin-topbar sticky top-0 z-20 border-b border-warm-200/80 bg-white/90 backdrop-blur-xl">
      <div className="flex h-14 items-center gap-2 px-4 md:px-6">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Menüyü aç"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-warm-200 bg-white text-warm-700 transition-colors hover:bg-warm-100 lg:hidden"
        >
          <Menu size={18} />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-bold tracking-tight text-charcoal-900">{current.label}</h1>
          {current.hint && <p className="hidden truncate text-xs text-warm-500 sm:block">{current.hint}</p>}
        </div>

        {/* Hızlı arama */}
        <button
          type="button"
          onClick={onSearch}
          aria-label="Ara veya sayfaya git"
          className="flex h-9 shrink-0 items-center gap-2 rounded-lg border border-warm-200 bg-white px-2.5 text-[13px] text-warm-500 transition-colors hover:border-warm-300 hover:text-charcoal-900 md:w-52 lg:hidden"
        >
          <Search size={16} className="shrink-0" />
          <span className="hidden flex-1 text-left md:inline">Ara, git…</span>
          <kbd className="hidden rounded-md border border-warm-200 bg-cream-50 px-1.5 py-0.5 text-[10px] font-semibold text-warm-500 md:inline">
            {IS_MAC ? '⌘K' : 'Ctrl K'}
          </kbd>
        </button>

        {/* Bekleyen işler */}
        <Dropdown
          width="w-72"
          trigger={({ toggle }) => (
            <button
              type="button"
              onClick={toggle}
              className="relative grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-warm-200 bg-white text-warm-600 transition-colors hover:bg-warm-100 hover:text-charcoal-900"
              aria-label={total > 0 ? `${total} bekleyen iş` : 'Bekleyen iş yok'}
              title={total > 0 ? `${total} bekleyen iş` : 'Bekleyen iş yok'}
            >
              <Bell size={17} />
              {total > 0 && (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-orange-500 px-1.5 text-[10px] font-bold text-white ring-2 ring-white">
                  {total > 99 ? '99+' : total}
                </span>
              )}
            </button>
          )}
        >
          {({ close }) => (
            <>
              <div className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-warm-400">Bekleyen işler</div>
              {total === 0 ? (
                <div className="flex items-center gap-2 px-3 py-3 text-sm font-semibold text-emerald-700">
                  <CheckCircle2 size={16} /> Her şey yolunda
                </div>
              ) : (
                items
                  .filter((i) => i.count > 0)
                  .map((i) => (
                    <DropdownItem
                      key={i.key}
                      icon={i.icon}
                      onClick={() => {
                        close();
                        onGo(i.target);
                      }}
                      rightSlot={
                        <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-700">{i.count}</span>
                      }
                    >
                      {i.label}
                    </DropdownItem>
                  ))
              )}
            </>
          )}
        </Dropdown>

        {/* Yeni ekle */}
        <Dropdown
          width="w-56"
          trigger={({ toggle, open }) => (
            <button
              type="button"
              onClick={toggle}
              aria-expanded={open}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-orange-500 px-3 text-[13px] font-semibold text-white transition-colors hover:bg-orange-600"
            >
              <Plus size={17} />
              <span className="hidden sm:inline">Yeni</span>
              <ChevronDown size={14} className="hidden opacity-80 sm:block" />
            </button>
          )}
        >
          {({ close }) => (
            <>
              {CREATE_ACTIONS.map((a) => (
                <DropdownItem
                  key={a.id}
                  icon={a.icon}
                  onClick={() => {
                    close();
                    onAction(a.id);
                  }}
                >
                  {a.label}
                </DropdownItem>
              ))}
              <DropdownSeparator />
              <DropdownItem
                icon={ExternalLink}
                onClick={() => {
                  close();
                  onAction('open-site');
                }}
              >
                Siteyi aç
              </DropdownItem>
            </>
          )}
        </Dropdown>
      </div>
    </header>
  );
}

export default AdminTopbar;
