import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

// Açık modallar yığını: iç içe modalda (ör. form + "silinsin mi?") Esc yalnız en üsttekini kapatır
const openStack = [];

const SIZES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  '2xl': 'max-w-4xl',
  '3xl': 'max-w-5xl',
  full: 'max-w-6xl',
};

/**
 * Modal - portal tabanli, animasyonlu, escape ile kapanan dialog
 * props:
 *  open: boolean
 *  onClose: () => void
 *  title, description, icon (opsiyonel header)
 *  size: sm | md | lg | xl | 2xl
 *  closeOnOverlay: default true
 *  hideCloseButton: default false
 *  footer: ReactNode (opsiyonel) — altta sabit durur
 *  footerStart: ReactNode (opsiyonel) — footer'ın soluna (ör. "Sil" ya da kısa ipucu)
 *  dirty: true ise kapatmadan önce "kaydedilmemiş değişiklik" onayı sorulur
 *  onSubmit: verilirse Ctrl/⌘+Enter bunu çağırır
 */
function Modal({
  open,
  onClose,
  title,
  description,
  icon: Icon,
  iconTone = 'orange',
  size = 'md',
  closeOnOverlay = true,
  hideCloseButton = false,
  footer,
  footerStart,
  dirty = false,
  onSubmit,
  children,
  className = '',
}) {
  const dialogRef = useRef(null);
  // Kaydedilmemiş değişiklik varsa kapatmadan önce sor
  const requestClose = () => {
    if (dirty && !window.confirm('Kaydedilmemiş değişiklikler kaybolacak. Kapatılsın mı?')) return;
    onClose?.();
  };
  const onCloseRef = useRef(requestClose);
  const onSubmitRef = useRef(onSubmit);
  useEffect(() => {
    onCloseRef.current = requestClose;
    onSubmitRef.current = onSubmit;
  });

  useEffect(() => {
    if (!open) return;

    const token = {};
    openStack.push(token);
    const onKey = (e) => {
      if (openStack[openStack.length - 1] !== token) return;
      if (e.key === 'Escape') onCloseRef.current?.();
      else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && onSubmitRef.current) {
        e.preventDefault();
        onSubmitRef.current();
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Sadece açılışta focus — onClose her render'da değişince input'tan focus çalmasın
    const t = setTimeout(() => dialogRef.current?.focus(), 50);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      openStack.splice(openStack.indexOf(token), 1);
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const sizeClass = SIZES[size] || SIZES.md;

  const iconBgClass =
    iconTone === 'rose'
      ? 'bg-rose-100 text-rose-600'
      : iconTone === 'amber'
        ? 'bg-amber-100 text-amber-600'
        : iconTone === 'emerald'
          ? 'bg-emerald-100 text-emerald-600'
          : iconTone === 'blue'
            ? 'bg-blue-100 text-blue-600'
            : 'bg-orange-100 text-orange-600';

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 pt-6 sm:items-center sm:p-4 font-sans">
      <div
        className="absolute inset-0 bg-charcoal-900/50 backdrop-blur-sm animate-fade-in"
        onClick={() => closeOnOverlay && requestClose()}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'modal-title' : undefined}
        ref={dialogRef}
        tabIndex={-1}
        className={`relative flex max-h-[94vh] w-full ${sizeClass} animate-fade-up flex-col overflow-hidden rounded-t-2xl bg-white shadow-soft-xl ring-1 ring-warm-200/60 outline-none sm:max-h-[min(90vh,920px)] sm:rounded-2xl ${className}`}
      >
        {(title || !hideCloseButton) && (
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-warm-200/70 bg-white px-5 py-3.5">
            <div className="flex min-w-0 items-start gap-3">
              {Icon && (
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${iconBgClass}`}>
                  <Icon size={18} />
                </span>
              )}
              <div className="min-w-0">
                {title && (
                  <h2
                    id="modal-title"
                    className="truncate text-base font-bold tracking-tight text-charcoal-900"
                  >
                    {title}
                  </h2>
                )}
                {description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-warm-500">{description}</p>
                )}
              </div>
            </div>
            {!hideCloseButton && (
              <button
                type="button"
                onClick={requestClose}
                aria-label="Kapat"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-warm-500 transition-colors hover:bg-warm-100 hover:text-charcoal-900"
              >
                <X size={18} />
              </button>
            )}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {children}
        </div>
        {(footer || footerStart) && (
          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-warm-200/70 bg-[#faf9f7] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2 text-xs text-warm-500">
              {footerStart}
              {onSubmit && !footerStart && <span className="hidden sm:inline">Ctrl/⌘ + Enter ile kaydet</span>}
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export default Modal;
