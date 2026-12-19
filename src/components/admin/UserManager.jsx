import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../../lib/supabase';
import { Users, RefreshCw, Ban, CheckCircle, Loader2, ArrowUpDown, ChevronDown } from 'lucide-react';
import toast from 'react-hot-toast';
import { useConfirm, Button } from '../ui';
import {
  AdminToolbar,
  AdminSearchInput,
  AdminFilterSelect,
  AdminTableWrap,
  AdminPagination,
  AdminEmpty,
  AdminBadge,
  AdminIconButton,
} from './adminUi';
import { usePagination } from './usePagination';

const GENDER_LABEL = { male: 'Erkek', female: 'Kadın', other: 'Diğer' };

const SORTS = {
  newest: (a, b) => new Date(b.created_at) - new Date(a.created_at),
  oldest: (a, b) => new Date(a.created_at) - new Date(b.created_at),
  name: (a, b) => (a.full_name || a.email || '').localeCompare(b.full_name || b.email || '', 'tr'),
};

/** Sıralama seçici — filtre gibi turuncu yanmaz, ama aynı ölçüde durur. */
function SortSelect({ value, onChange, children }) {
  return (
    <div className="relative min-w-[9rem] flex-1 sm:flex-none">
      <ArrowUpDown size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-warm-400" />
      <select
        value={value}
        onChange={onChange}
        aria-label="Sıralama"
        className="h-9 w-full appearance-none rounded-lg border border-warm-200 bg-white pl-8 pr-7 text-[13px] font-semibold text-charcoal-900 transition-colors hover:border-warm-300 focus:outline-none"
      >
        {children}
      </select>
      <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-warm-400" />
    </div>
  );
}

function UserAvatar({ user }) {
  if (user.avatar_url) {
    return (
      <img
        width="28"
        height="28"
        src={user.avatar_url}
        alt={user.full_name || ''}
        loading="lazy"
        className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-warm-200"
      />
    );
  }
  return (
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-orange-100 text-[11px] font-bold text-orange-700">
      {(user.full_name?.[0] || user.email?.[0] || '?').toUpperCase()}
    </span>
  );
}

function StatusBadge({ banned }) {
  return banned ? (
    <AdminBadge tone="red" dot>
      Engelli
    </AdminBadge>
  ) : (
    <AdminBadge tone="green" dot>
      Aktif
    </AdminBadge>
  );
}

function UserManager() {
  const confirm = useConfirm();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState('all'); // all | active | banned
  const [gender, setGender] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  const loadUsers = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUsers(data);
    } catch (error) {
      console.error('Error loading users:', error);
      toast.error('Kullanıcılar yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleBanUser = async (userId, currentStatus) => {
    const user = users.find((u) => u.id === userId);
    const userName = user?.full_name || user?.email || 'Kullanıcı';
    const ok = await confirm({
      type: currentStatus ? 'info' : 'danger',
      title: currentStatus ? 'Kullanıcı engelini kaldır' : 'Kullanıcıyı engelle',
      description: currentStatus
        ? `"${userName}" adlı kullanıcının engelini kaldırmak istediğinize emin misiniz?`
        : `"${userName}" adlı kullanıcı engellenecek. Yorum yapamayacak ve hesabına erişemeyecek. Devam edilsin mi?`,
      confirmText: currentStatus ? 'Engeli Kaldır' : 'Engelle',
      cancelText: 'Vazgeç',
    });
    if (!ok) return;
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_banned: !currentStatus })
        .eq('id', userId);

      if (error) throw error;
      toast.success(currentStatus ? 'Kullanıcı engeli kaldırıldı' : 'Kullanıcı engellendi');
      loadUsers();
    } catch (error) {
      console.error('Error updating user status:', error);
      toast.error('İşlem yapılırken hata oluştu');
    }
  };

  const counts = useMemo(() => {
    const total = users.length;
    const banned = users.filter((u) => u.is_banned).length;
    return { total, banned, active: total - banned };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLocaleLowerCase('tr-TR');
    const list = users.filter((u) => {
      if (filter === 'active' && u.is_banned) return false;
      if (filter === 'banned' && !u.is_banned) return false;
      if (gender !== 'all') {
        if (gender === 'none' ? GENDER_LABEL[u.gender] : u.gender !== gender) return false;
      }
      if (!q) return true;
      return (
        u.email?.toLocaleLowerCase('tr-TR').includes(q) ||
        u.full_name?.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
    return [...list].sort(SORTS[sortBy] || SORTS.newest);
  }, [users, searchTerm, filter, gender, sortBy]);

  const pager = usePagination(filteredUsers, { resetKey: `${searchTerm}|${filter}|${gender}|${sortBy}` });

  const hasActiveFilters = Boolean(searchTerm) || filter !== 'all' || gender !== 'all';
  const clearFilters = () => {
    setSearchTerm('');
    setFilter('all');
    setGender('all');
  };

  const fmtDate = (d) =>
    new Date(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="space-y-3">
      <AdminToolbar
        search={
          <AdminSearchInput
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="İsim veya e-posta ile ara..."
          />
        }
        filters={
          <>
            <AdminFilterSelect
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label="Kullanıcı durumu"
            >
              <option value="all">Tümü ({counts.total})</option>
              <option value="active">Aktif ({counts.active})</option>
              <option value="banned">Engelli ({counts.banned})</option>
            </AdminFilterSelect>
            <AdminFilterSelect value={gender} onChange={(e) => setGender(e.target.value)} aria-label="Cinsiyet">
              <option value="all">Tüm cinsiyetler</option>
              <option value="male">Erkek</option>
              <option value="female">Kadın</option>
              <option value="other">Diğer</option>
              <option value="none">Belirtilmemiş</option>
            </AdminFilterSelect>
            <SortSelect value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="newest">En yeni kayıt</option>
              <option value="oldest">En eski kayıt</option>
              <option value="name">İsim (A–Z)</option>
            </SortSelect>
          </>
        }
        onClear={clearFilters}
        hasActiveFilters={hasActiveFilters}
        resultCount={loading ? null : filteredUsers.length}
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            iconLeft={RefreshCw}
            onClick={loadUsers}
            loading={loading}
          >
            Yenile
          </Button>
        }
      />

      {loading && users.length === 0 ? (
        <div className="flex h-48 items-center justify-center rounded-2xl border border-warm-200/70 bg-white">
          <Loader2 size={22} className="animate-spin text-orange-500" />
        </div>
      ) : filteredUsers.length === 0 ? (
        <AdminEmpty
          icon={Users}
          title="Kullanıcı bulunamadı"
          description={hasActiveFilters ? 'Filtreleri değiştirip tekrar deneyin.' : undefined}
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                Filtreleri temizle
              </Button>
            ) : null
          }
        />
      ) : (
        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          {/* Masaüstü tablo */}
          <table className="hidden md:table">
            <thead>
              <tr>
                <th>Kullanıcı</th>
                <th>Doğum yılı</th>
                <th>Cinsiyet</th>
                <th>Kayıt</th>
                <th>Durum</th>
                <th>
                  <span className="block text-right">İşlem</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {pager.items.map((user) => (
                <tr key={user.id}>
                  <td className="max-w-[22rem]">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar user={user} />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-charcoal-900">{user.full_name || 'İsimsiz'}</div>
                        <div className="truncate text-[11px] text-warm-500">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="tabular-nums text-warm-700">{user.birth_year || '—'}</td>
                  <td className="text-warm-700">{GENDER_LABEL[user.gender] || '—'}</td>
                  <td className="whitespace-nowrap text-xs tabular-nums text-warm-600">{fmtDate(user.created_at)}</td>
                  <td>
                    <StatusBadge banned={user.is_banned} />
                  </td>
                  <td>
                    <div className="flex justify-end">
                      <AdminIconButton
                        icon={user.is_banned ? CheckCircle : Ban}
                        label={user.is_banned ? 'Engeli Aç' : 'Engelle'}
                        tone={user.is_banned ? 'success' : 'danger'}
                        onClick={() => handleBanUser(user.id, user.is_banned)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Mobil liste */}
          <ul className="divide-y divide-warm-100 md:hidden">
            {pager.items.map((user) => (
              <li key={user.id} className="flex items-center gap-2.5 px-3 py-2">
                <UserAvatar user={user} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] font-semibold text-charcoal-900">
                      {user.full_name || 'İsimsiz'}
                    </span>
                    <StatusBadge banned={user.is_banned} />
                  </div>
                  <div className="truncate text-[11px] text-warm-500">
                    {user.email} · {new Date(user.created_at).toLocaleDateString('tr-TR')}
                  </div>
                </div>
                <AdminIconButton
                  icon={user.is_banned ? CheckCircle : Ban}
                  label={user.is_banned ? 'Engeli Aç' : 'Engelle'}
                  tone={user.is_banned ? 'success' : 'danger'}
                  onClick={() => handleBanUser(user.id, user.is_banned)}
                />
              </li>
            ))}
          </ul>
        </AdminTableWrap>
      )}
    </div>
  );
}

export default UserManager;
