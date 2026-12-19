import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Loader2,
  Mail,
  MailOpen,
  Phone,
  MapPin,
  Trash2,
  MessageCircle,
  User,
  Reply,
  Copy,
  Settings2,
  ChevronLeft,
  ChevronRight,
  CheckCheck,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import toast from 'react-hot-toast';
import { useConfirm, TextField, Button, Modal } from '../ui';
import {
  AdminToolbar,
  AdminSearchInput,
  AdminTabs,
  AdminTableWrap,
  AdminPagination,
  AdminEmpty,
  AdminBadge,
  AdminIconButton,
  AdminBulkBar,
  AdminBulkButton,
} from './adminUi';
import { usePagination } from './usePagination';

const DEFAULT_CONTACT = {
  email: 'eminaydinyazilim@gmail.com',
  phone: '0553 882 76 46',
  address: 'İstanbul, Türkiye',
};

const formatDate = (dateStr) => {
  const d = new Date(dateStr);
  return d.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/** Gelen kutusu tarzı kısa tarih: bugün → saat, bu yıl → gün ay, daha eski → gg.aa.yyyy */
const shortDate = (dateStr) => {
  const d = new Date(dateStr);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  }
  if (d.getFullYear() === now.getFullYear()) {
    return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
  }
  return d.toLocaleDateString('tr-TR');
};

const initials = (name) => {
  const parts = (name || '?').trim().split(/\s+/);
  if (parts.length === 1) return (parts[0][0] || '?').toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

function ContactManager({ onUnreadChange }) {
  const confirm = useConfirm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(true);
  const [infoOpen, setInfoOpen] = useState(false);
  const [contactInfo, setContactInfo] = useState({ email: '', phone: '', address: '' });
  const [savedInfo, setSavedInfo] = useState({ email: '', phone: '', address: '' });
  const [viewerMessageId, setViewerMessageId] = useState(null);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('all'); // all | unread | read
  const [selected, setSelected] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  /** Listede ve modalda her zaman güncel satır kullanılır */
  const viewerMessage = useMemo(
    () =>
      viewerMessageId == null ? null : messages.find((m) => m.id === viewerMessageId) ?? null,
    [messages, viewerMessageId]
  );

  /** Tam metni tek satıra indirger — listede sığdırır */
  const previewMessage = (text, max = 160) => {
    const t = (text || '').replace(/\s+/g, ' ').trim();
    if (!t) return '—';
    return t.length > max ? `${t.slice(0, max)}…` : t;
  };

  const loadMessages = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setMessagesLoading(true);
    try {
      const { data, error } = await supabase
        .from('contact_messages')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      const list = data || [];
      setMessages(list);
      onUnreadChange?.(list.filter((m) => !m.is_read).length);
    } catch (error) {
      console.error('Error loading messages:', error);
      if (!quiet) toast.error('Mesajlar yüklenemedi');
      setMessages([]);
      onUnreadChange?.(0);
    } finally {
      setMessagesLoading(false);
    }
  }, [onUnreadChange]);

  const syncUnreadFromList = (list) => {
    onUnreadChange?.(list.filter((m) => !m.is_read).length);
  };

  const loadContent = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('site_content')
        .select('content')
        .eq('section_key', 'contact_info')
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          setContactInfo(DEFAULT_CONTACT);
          setSavedInfo(DEFAULT_CONTACT);
        } else {
          throw error;
        }
      } else {
        try {
          const parsed = JSON.parse(data.content);
          const next = {
            email: parsed.email || '',
            phone: parsed.phone || '',
            address: parsed.address || '',
          };
          setContactInfo(next);
          setSavedInfo(next);
        } catch (e) {
          console.error('Error parsing contact info:', e);
          setContactInfo({ email: '', phone: '', address: '' });
        }
      }
    } catch (error) {
      console.error('Error loading contact info:', error);
      toast.error('İletişim bilgileri yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContent();
    loadMessages();

    const channel = supabase
      .channel('admin-contact-messages')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'contact_messages' },
        () => loadMessages({ quiet: true })
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadContent, loadMessages]);

  const handleSave = async (e) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const { error } = await supabase.from('site_content').upsert(
        {
          section_key: 'contact_info',
          title: 'İletişim Bilgileri',
          subtitle: 'Bize Ulaşın',
          content: JSON.stringify(contactInfo),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'section_key' }
      );
      if (error) throw error;
      setSavedInfo(contactInfo);
      toast.success('İletişim bilgileri güncellendi');
      setInfoOpen(false);
    } catch (error) {
      console.error('Error saving contact info:', error);
      toast.error('Kaydedilirken hata oluştu');
    } finally {
      setSaving(false);
    }
  };

  const infoDirty =
    contactInfo.email !== savedInfo.email ||
    contactInfo.phone !== savedInfo.phone ||
    contactInfo.address !== savedInfo.address;

  const closeInfo = () => {
    setContactInfo(savedInfo);
    setInfoOpen(false);
  };

  const markAsRead = async (id, isRead, silent = false) => {
    try {
      const { error } = await supabase
        .from('contact_messages')
        .update({ is_read: isRead })
        .eq('id', id);
      if (error) throw error;
      setMessages((prev) => {
        const next = prev.map((m) => (m.id === id ? { ...m, is_read: isRead } : m));
        syncUnreadFromList(next);
        return next;
      });
      if (!silent) {
        toast.success(isRead ? 'Okundu işaretlendi' : 'Okunmadı işaretlendi');
      }
    } catch (_err) {
      if (!silent) toast.error('Güncellenemedi');
    }
  };

  const openViewer = (msg) => {
    setViewerMessageId(msg?.id ?? null);
    if (msg && !msg.is_read) {
      markAsRead(msg.id, true, true);
    }
  };

  const deleteMessage = async (id) => {
    const ok = await confirm({
      type: 'danger',
      title: 'Mesajı sil',
      description: 'Bu mesaj kalıcı olarak silinecek. Bu işlem geri alınamaz.',
      confirmText: 'Evet, Sil',
      cancelText: 'Vazgeç',
    });
    if (!ok) return;
    try {
      const { error } = await supabase.from('contact_messages').delete().eq('id', id);
      if (error) throw error;
      setMessages((prev) => {
        const next = prev.filter((m) => m.id !== id);
        syncUnreadFromList(next);
        return next;
      });
      setSelected((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (viewerMessageId === id) setViewerMessageId(null);
      toast.success('Mesaj silindi');
    } catch (_err) {
      toast.error('Silinemedi');
    }
  };

  /** Modal içinden sil */
  const deleteFromViewer = () => {
    if (viewerMessage) deleteMessage(viewerMessage.id);
  };

  /* ---------- Toplu işlemler ---------- */
  const bulkMarkRead = async (isRead) => {
    const ids = [...selected];
    if (!ids.length) return;
    setBulkBusy(true);
    try {
      const { error } = await supabase
        .from('contact_messages')
        .update({ is_read: isRead })
        .in('id', ids);
      if (error) throw error;
      const idSet = new Set(ids);
      setMessages((prev) => {
        const next = prev.map((m) => (idSet.has(m.id) ? { ...m, is_read: isRead } : m));
        syncUnreadFromList(next);
        return next;
      });
      setSelected(new Set());
      toast.success(
        isRead ? `${ids.length} mesaj okundu işaretlendi` : `${ids.length} mesaj okunmadı işaretlendi`
      );
    } catch (_err) {
      toast.error('Güncellenemedi');
    } finally {
      setBulkBusy(false);
    }
  };

  const bulkDelete = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    const ok = await confirm({
      type: 'danger',
      title: `${ids.length} mesajı sil`,
      description: 'Seçili mesajlar kalıcı olarak silinecek. Bu işlem geri alınamaz.',
      confirmText: 'Evet, Sil',
      cancelText: 'Vazgeç',
    });
    if (!ok) return;
    setBulkBusy(true);
    try {
      const { error } = await supabase.from('contact_messages').delete().in('id', ids);
      if (error) throw error;
      const idSet = new Set(ids);
      setMessages((prev) => {
        const next = prev.filter((m) => !idSet.has(m.id));
        syncUnreadFromList(next);
        return next;
      });
      if (viewerMessageId != null && idSet.has(viewerMessageId)) setViewerMessageId(null);
      setSelected(new Set());
      toast.success(`${ids.length} mesaj silindi`);
    } catch (_err) {
      toast.error('Silinemedi');
    } finally {
      setBulkBusy(false);
    }
  };

  const copyEmail = async (email) => {
    try {
      await navigator.clipboard.writeText(email);
      toast.success('E-posta kopyalandı');
    } catch (_err) {
      toast.error('Kopyalanamadı');
    }
  };

  const replyMailHref = useMemo(() => {
    if (!viewerMessage) return '';
    return `mailto:${encodeURIComponent(viewerMessage.email)}?subject=${encodeURIComponent(
      `[Kuralı Ne?] Mesajınız — ${viewerMessage.name?.trim() || 'Ziyaretçi'}`
    )}&body=${encodeURIComponent(
      `\n\n--- Önceki ileti (${formatDate(viewerMessage.created_at)}) ---\n${viewerMessage.message || ''}`
    )}`;
  }, [viewerMessage]);

  const unreadCount = messages.filter((m) => !m.is_read).length;
  const readCount = messages.length - unreadCount;

  const filteredMessages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      // Açık olan mesaj (okununca) sekmeden düşmesin
      if (m.id !== viewerMessageId) {
        if (tab === 'unread' && m.is_read) return false;
        if (tab === 'read' && !m.is_read) return false;
      }
      if (!q) return true;
      return (
        m.name?.toLowerCase().includes(q) ||
        m.email?.toLowerCase().includes(q) ||
        m.subject?.toLowerCase().includes(q) ||
        m.message?.toLowerCase().includes(q)
      );
    });
  }, [messages, search, tab, viewerMessageId]);

  const pager = usePagination(filteredMessages, { resetKey: `${search}|${tab}` });

  /* Modal içinde önceki / sonraki */
  const viewerIndex = viewerMessage ? filteredMessages.findIndex((m) => m.id === viewerMessage.id) : -1;
  const prevMsg = viewerIndex > 0 ? filteredMessages[viewerIndex - 1] : null;
  const nextMsg =
    viewerIndex >= 0 && viewerIndex < filteredMessages.length - 1 ? filteredMessages[viewerIndex + 1] : null;

  const pageIds = pager.items.map((m) => m.id);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const someOnPageSelected = pageIds.some((id) => selected.has(id));

  const toggleOne = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePage = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const changeTab = (id) => {
    setTab(id);
    setSelected(new Set());
  };

  const selectedMsgs = messages.filter((m) => selected.has(m.id));
  const selectedHasUnread = selectedMsgs.some((m) => !m.is_read);
  const selectedHasRead = selectedMsgs.some((m) => m.is_read);

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center rounded-2xl border border-warm-200/70 bg-white">
        <Loader2 className="animate-spin text-orange-500" size={22} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdminTabs
          value={tab}
          onChange={changeTab}
          tabs={[
            { id: 'all', label: 'Tümü', count: messages.length },
            { id: 'unread', label: 'Okunmamış', count: unreadCount },
            { id: 'read', label: 'Okunmuş', count: readCount },
          ]}
        />
        <Button variant="secondary" size="sm" iconLeft={Settings2} onClick={() => setInfoOpen(true)}>
          İletişim bilgileri
        </Button>
      </div>

      <AdminToolbar
        search={
          <AdminSearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="İsim, e-posta veya mesaj ile ara..."
          />
        }
        onClear={() => setSearch('')}
        hasActiveFilters={Boolean(search)}
        resultCount={filteredMessages.length}
      />

      {messagesLoading ? (
        <div className="flex h-48 items-center justify-center rounded-2xl border border-warm-200/70 bg-white">
          <Loader2 className="animate-spin text-orange-500" size={22} />
        </div>
      ) : messages.length === 0 ? (
        <AdminEmpty
          icon={MessageCircle}
          title="Henüz mesaj bulunmuyor"
          description="İletişim formundan gelen mesajlar burada listelenecek."
        />
      ) : filteredMessages.length === 0 ? (
        <AdminEmpty
          icon={MessageCircle}
          title="Sonuç bulunamadı"
          description={
            search
              ? 'Aramanızla eşleşen mesaj yok.'
              : tab === 'unread'
                ? 'Okunmamış mesaj yok — hepsi okundu.'
                : 'Bu sekmede mesaj yok.'
          }
          action={
            search || tab !== 'all' ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearch('');
                  changeTab('all');
                }}
              >
                Filtreleri temizle
              </Button>
            ) : null
          }
        />
      ) : (
        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          {/* Başlık satırı */}
          <div className="flex h-9 items-center gap-3 border-b border-warm-200/70 bg-[#faf9f7] px-3 text-[11px] font-bold uppercase tracking-wide text-warm-500">
            <input
              type="checkbox"
              checked={allOnPageSelected}
              ref={(el) => {
                if (el) el.indeterminate = !allOnPageSelected && someOnPageSelected;
              }}
              onChange={togglePage}
              aria-label="Bu sayfadakilerin tümünü seç"
              className="h-3.5 w-3.5 accent-orange-500"
            />
            <span className="w-2" aria-hidden />
            <span className="hidden w-52 shrink-0 sm:block">Gönderen</span>
            <span className="hidden flex-1 sm:block">Mesaj</span>
            <span className="flex-1 sm:hidden">Mesajlar</span>
            <span className="hidden w-24 text-right sm:block">Tarih</span>
            <span className="hidden w-[4.5rem] sm:block" aria-hidden />
          </div>

          <ul className="divide-y divide-warm-100">
            {pager.items.map((msg) => {
              const unread = !msg.is_read;
              const isSel = selected.has(msg.id);
              const isOpen = msg.id === viewerMessageId;
              return (
                <li
                  key={msg.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openViewer(msg)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openViewer(msg);
                    }
                  }}
                  className={`group flex cursor-pointer items-center gap-3 px-3 py-2 text-[13px] transition-colors focus:outline-none focus-visible:bg-orange-50/60 ${
                    isSel || isOpen ? 'bg-orange-50/70' : 'bg-white hover:bg-[#fbfaf8]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSel}
                    onChange={() => toggleOne(msg.id)}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`${msg.name || 'Mesaj'} seç`}
                    className="h-3.5 w-3.5 shrink-0 accent-orange-500"
                  />
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${unread ? 'bg-orange-500' : 'bg-transparent'}`}
                    title={unread ? 'Okunmadı' : undefined}
                    aria-label={unread ? 'Okunmadı' : undefined}
                  />

                  {/* Masaüstü: tek satır */}
                  <div className="hidden min-w-0 w-52 shrink-0 sm:block">
                    <div className={`truncate ${unread ? 'font-bold text-charcoal-900' : 'font-medium text-warm-700'}`}>
                      {msg.name || 'Ziyaretçi'}
                    </div>
                    <div className="truncate text-[11px] text-warm-500">{msg.email}</div>
                  </div>
                  <p className={`hidden min-w-0 flex-1 truncate sm:block ${unread ? 'font-semibold text-charcoal-900' : 'text-warm-600'}`}>
                    {previewMessage(msg.message)}
                  </p>

                  {/* Mobil: iki satır */}
                  <div className="min-w-0 flex-1 sm:hidden">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className={`truncate ${unread ? 'font-bold text-charcoal-900' : 'font-medium text-warm-700'}`}>
                        {msg.name || 'Ziyaretçi'}
                      </span>
                      <span className={`shrink-0 text-[11px] tabular-nums ${unread ? 'font-semibold text-charcoal-900' : 'text-warm-500'}`}>
                        {shortDate(msg.created_at)}
                      </span>
                    </div>
                    <p className={`truncate text-xs ${unread ? 'text-charcoal-800' : 'text-warm-500'}`}>
                      {previewMessage(msg.message, 90)}
                    </p>
                  </div>

                  <span
                    className={`hidden w-24 shrink-0 text-right text-xs tabular-nums sm:block ${unread ? 'font-semibold text-charcoal-900' : 'text-warm-500'}`}
                    title={formatDate(msg.created_at)}
                  >
                    {shortDate(msg.created_at)}
                  </span>

                  <div
                    className="hidden w-[4.5rem] shrink-0 items-center justify-end gap-0.5 sm:flex"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <AdminIconButton
                      icon={unread ? MailOpen : Mail}
                      label={unread ? 'Okundu işaretle' : 'Okunmadı işaretle'}
                      tone="brand"
                      onClick={() => markAsRead(msg.id, unread)}
                    />
                    <AdminIconButton icon={Trash2} label="Sil" tone="danger" onClick={() => deleteMessage(msg.id)} />
                  </div>
                </li>
              );
            })}
          </ul>
        </AdminTableWrap>
      )}

      <AdminBulkBar count={selected.size} onClear={() => setSelected(new Set())}>
        {selectedHasUnread && (
          <AdminBulkButton icon={CheckCheck} onClick={() => bulkMarkRead(true)} disabled={bulkBusy}>
            Okundu işaretle
          </AdminBulkButton>
        )}
        {selectedHasRead && (
          <AdminBulkButton icon={Mail} onClick={() => bulkMarkRead(false)} disabled={bulkBusy}>
            Okunmadı yap
          </AdminBulkButton>
        )}
        <AdminBulkButton icon={Trash2} tone="danger" onClick={bulkDelete} disabled={bulkBusy}>
          Sil
        </AdminBulkButton>
      </AdminBulkBar>

      {/* Mesaj görüntüleyici */}
      <Modal
        open={Boolean(viewerMessage)}
        onClose={() => setViewerMessageId(null)}
        size="xl"
        icon={User}
        title={viewerMessage?.name || 'Ziyaretçi'}
        description={viewerMessage ? `${viewerMessage.email} · ${formatDate(viewerMessage.created_at)}` : ''}
        footerStart={
          viewerMessage ? (
            <div className="flex items-center gap-1">
              <AdminIconButton
                icon={ChevronLeft}
                label="Önceki mesaj"
                onClick={() => prevMsg && openViewer(prevMsg)}
                disabled={!prevMsg}
              />
              <AdminIconButton
                icon={ChevronRight}
                label="Sonraki mesaj"
                onClick={() => nextMsg && openViewer(nextMsg)}
                disabled={!nextMsg}
              />
              {viewerIndex >= 0 && (
                <span className="px-1 tabular-nums">
                  {viewerIndex + 1} / {filteredMessages.length}
                </span>
              )}
            </div>
          ) : null
        }
        footer={
          viewerMessage ? (
            <>
              <button
                type="button"
                onClick={() => deleteFromViewer()}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
              >
                <Trash2 size={14} aria-hidden /> Sil
              </button>
              <Button
                variant="secondary"
                size="sm"
                iconLeft={viewerMessage.is_read ? Mail : CheckCheck}
                onClick={() => markAsRead(viewerMessage.id, !viewerMessage.is_read)}
              >
                {viewerMessage.is_read ? 'Okunmadı yap' : 'Okundu işaretle'}
              </Button>
              <Button size="sm" href={replyMailHref} iconLeft={Reply}>
                Yanıtla
              </Button>
            </>
          ) : null
        }
      >
        {viewerMessage && (
          <div className="space-y-3">
            <dl className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-2 rounded-xl border border-warm-200/70 bg-[#faf9f7] px-3.5 py-3 text-[13px]">
              <dt className="text-xs font-semibold text-warm-500">Gönderen</dt>
              <dd className="flex min-w-0 items-center gap-2 font-semibold text-charcoal-900">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-orange-100 text-[10px] font-bold text-orange-700">
                  {initials(viewerMessage.name)}
                </span>
                <span className="truncate">{viewerMessage.name || 'Ziyaretçi'}</span>
              </dd>

              <dt className="self-center text-xs font-semibold text-warm-500">E-posta</dt>
              <dd className="flex min-w-0 items-center gap-1">
                <a
                  href={`mailto:${viewerMessage.email}`}
                  className="truncate font-semibold text-orange-700 hover:text-orange-800 hover:underline"
                >
                  {viewerMessage.email}
                </a>
                <AdminIconButton icon={Copy} label="E-postayı kopyala" onClick={() => copyEmail(viewerMessage.email)} />
              </dd>

              <dt className="text-xs font-semibold text-warm-500">Tarih</dt>
              <dd className="text-charcoal-900">{formatDate(viewerMessage.created_at)}</dd>

              {viewerMessage.subject ? (
                <>
                  <dt className="text-xs font-semibold text-warm-500">Konu</dt>
                  <dd className="text-charcoal-900">{viewerMessage.subject}</dd>
                </>
              ) : null}

              <dt className="text-xs font-semibold text-warm-500">Durum</dt>
              <dd>
                {viewerMessage.is_read ? (
                  <AdminBadge tone="green" dot>
                    Okundu
                  </AdminBadge>
                ) : (
                  <AdminBadge tone="orange" dot>
                    Okunmadı
                  </AdminBadge>
                )}
              </dd>
            </dl>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-warm-500">Mesaj</p>
              <div className="max-h-[min(50vh,26rem)] overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-warm-200/70 bg-white p-3.5 text-sm leading-relaxed text-charcoal-900">
                {viewerMessage.message || '—'}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Yayındaki iletişim bilgileri */}
      <Modal
        open={infoOpen}
        onClose={closeInfo}
        size="md"
        icon={Settings2}
        title="İletişim bilgileri"
        description="Sitede (/iletisim) yayında görünen iletişim kutusu."
        dirty={infoDirty}
        onSubmit={() => handleSave()}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={closeInfo}>
              Vazgeç
            </Button>
            <Button size="sm" loading={saving} onClick={() => handleSave()} disabled={!infoDirty}>
              Kaydet ve yayına al
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-3">
          <TextField
            label="E-posta"
            type="email"
            value={contactInfo.email}
            onChange={(e) => setContactInfo({ ...contactInfo, email: e.target.value })}
            icon={Mail}
            tone="subtle"
            placeholder="iletisim@siteniz.com"
          />
          <TextField
            label="Telefon"
            type="text"
            value={contactInfo.phone}
            onChange={(e) => setContactInfo({ ...contactInfo, phone: e.target.value })}
            icon={Phone}
            tone="subtle"
            placeholder="05XX XXX XX XX"
          />
          <TextField
            as="textarea"
            label="Konum özeti"
            rows={2}
            value={contactInfo.address}
            onChange={(e) => setContactInfo({ ...contactInfo, address: e.target.value })}
            icon={MapPin}
            tone="subtle"
            placeholder="İl, Türkiye"
            hint="/iletisim ve şema için tek satır yeter."
          />
          <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
        </form>
      </Modal>
    </div>
  );
}

export default ContactManager;
