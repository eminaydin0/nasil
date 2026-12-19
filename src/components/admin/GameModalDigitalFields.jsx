import { Download, Trash2, Plus } from 'lucide-react';
import { AdminFormSection, AdminField, adminInput } from './adminUi';
import {
  isDigitalGameCategory,
  DIGITAL_PLATFORMS,
  DOWNLOAD_STORES,
  emptyDigitalInfo,
} from '../../constants/digitalGames';

const REQ_FIELDS = [
  { key: 'os', label: 'İşletim sistemi', placeholder: 'Windows 10 64-bit' },
  { key: 'cpu', label: 'İşlemci', placeholder: 'Intel i5-8400 / Ryzen 5 2600' },
  { key: 'ram', label: 'RAM', placeholder: '8 GB' },
  { key: 'gpu', label: 'Ekran kartı', placeholder: 'GTX 1060 3GB / RX 580' },
  { key: 'storage', label: 'Depolama', placeholder: '70 GB boş alan' },
  { key: 'notes', label: 'Not', placeholder: 'DirectX 12, internet gerekli...' },
];

const TIERS = [
  { key: 'minimum', label: 'Minimum' },
  { key: 'recommended', label: 'Önerilen' },
];

/** Minimum / önerilen gereksinimleri yan yana tek tabloda gösterir. */
function ReqTable({ requirements, onChange }) {
  return (
    <div className="overflow-hidden rounded-lg border border-warm-200">
      <div className="grid grid-cols-[5.5rem_1fr_1fr] gap-x-2 border-b border-warm-200 bg-[#faf9f7] px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-warm-500 sm:grid-cols-[8rem_1fr_1fr]">
        <span>Sistem</span>
        {TIERS.map((t) => (
          <span key={t.key}>{t.label}</span>
        ))}
      </div>
      <div className="space-y-1.5 p-2.5">
        {REQ_FIELDS.map(({ key, label, placeholder }) => (
          <div key={key} className="grid grid-cols-[5.5rem_1fr_1fr] items-center gap-x-2 sm:grid-cols-[8rem_1fr_1fr]">
            <span className="text-xs font-semibold text-warm-700">{label}</span>
            {TIERS.map((t) => (
              <input
                key={t.key}
                type="text"
                value={requirements?.[t.key]?.[key] || ''}
                onChange={(e) => onChange(t.key, key, e.target.value)}
                className={`${adminInput} min-w-0`}
                placeholder={placeholder}
                aria-label={`${t.label} ${label}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function GameModalDigitalFields({ category, digitalInfo, onChange }) {
  if (!isDigitalGameCategory(category)) return null;

  const info = digitalInfo || emptyDigitalInfo();
  const downloads = info.downloads || [];

  const setField = (field, value) => {
    onChange({ ...info, [field]: value });
  };

  const setReq = (tierKey, field, value) => {
    onChange({
      ...info,
      requirements: {
        ...info.requirements,
        [tierKey]: {
          ...info.requirements[tierKey],
          [field]: value,
        },
      },
    });
  };

  const togglePlatform = (platform) => {
    const set = new Set(info.platforms || []);
    if (set.has(platform)) set.delete(platform);
    else set.add(platform);
    setField('platforms', [...set]);
  };

  const toggleDownloadStore = (store) => {
    const list = [...downloads];
    const index = list.findIndex((d) => d.label === store);
    if (index >= 0) {
      list.splice(index, 1);
    } else {
      list.push({ label: store, url: '' });
    }
    setField('downloads', list);
  };

  const updateDownload = (index, field, value) => {
    const list = downloads.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    );
    setField('downloads', list);
  };

  const removeDownload = (index) => {
    setField('downloads', downloads.filter((_, i) => i !== index));
  };

  const addCustomDownload = () => {
    setField('downloads', [...downloads, { label: 'Diğer', url: '' }]);
  };

  const isStoreSelected = (store) => downloads.some((d) => d.label === store);

  const chip = (active, tone) =>
    `inline-flex h-7 items-center rounded-md px-2.5 text-xs font-semibold transition-colors ${
      active
        ? tone === 'green'
          ? 'bg-emerald-600 text-white'
          : 'bg-charcoal-900 text-white'
        : 'border border-warm-200 bg-white text-warm-600 hover:border-warm-300 hover:text-charcoal-900'
    }`;

  return (
    <AdminFormSection
      title="Dijital oyun bilgileri"
      description="Platform, indirme kaynakları ve sistem gereksinimleri. Yalnız dijital kategorilerde görünür."
    >
      <div>
        <p className="mb-1.5 text-xs font-semibold text-warm-700">Platformlar</p>
        <div className="flex flex-wrap gap-1.5">
          {DIGITAL_PLATFORMS.map((p) => {
            const active = (info.platforms || []).includes(p);
            return (
              <button key={p} type="button" aria-pressed={active} onClick={() => togglePlatform(p)} className={chip(active)}>
                {p}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-warm-700">
          <Download size={13} />
          Nereden indirilir? <span className="font-normal text-warm-500">(birden fazla seçebilirsin)</span>
        </p>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {DOWNLOAD_STORES.map((store) => {
            const active = isStoreSelected(store);
            return (
              <button
                key={store}
                type="button"
                aria-pressed={active}
                onClick={() => toggleDownloadStore(store)}
                className={chip(active, 'green')}
              >
                {store}
              </button>
            );
          })}
        </div>

        {downloads.length > 0 ? (
          <div className="space-y-1.5">
            {downloads.map((item, index) => (
              <div key={`${item.label}-${index}`} className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
                <div className="shrink-0 sm:w-36">
                  {DOWNLOAD_STORES.includes(item.label) ? (
                    <span className="inline-flex h-9 w-full items-center rounded-lg bg-emerald-50 px-3 text-xs font-semibold text-emerald-800">
                      {item.label}
                    </span>
                  ) : (
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) => updateDownload(index, 'label', e.target.value)}
                      className={adminInput}
                      placeholder="Mağaza adı"
                      aria-label="Mağaza adı"
                    />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  <input
                    type="url"
                    value={item.url}
                    onChange={(e) => updateDownload(index, 'url', e.target.value)}
                    className={adminInput}
                    placeholder="https://..."
                    aria-label={`${item.label} bağlantısı`}
                  />
                  <button
                    type="button"
                    onClick={() => removeDownload(index)}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-warm-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                    title="Kaldır"
                    aria-label="Kaldır"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-warm-500">Yukarıdan mağaza seç veya özel kaynak ekle.</p>
        )}

        <button
          type="button"
          onClick={addCustomDownload}
          className="mt-1.5 inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50"
        >
          <Plus size={13} />
          Özel kaynak ekle
        </button>
      </div>

      <AdminField label="Dosya boyutu" className="max-w-xs">
        <input
          type="text"
          value={info.fileSize || ''}
          onChange={(e) => setField('fileSize', e.target.value)}
          className={adminInput}
          placeholder="85 GB / 1.2 GB"
        />
      </AdminField>

      <div>
        <p className="mb-1.5 text-xs font-semibold text-warm-700">Sistem gereksinimleri</p>
        <ReqTable requirements={info.requirements} onChange={setReq} />
      </div>
    </AdminFormSection>
  );
}

export default GameModalDigitalFields;
