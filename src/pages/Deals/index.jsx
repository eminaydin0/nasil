import { useState } from 'react';
import { Tag, RefreshCw, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import Breadcrumb from '../../components/common/Breadcrumb';
import DealCard from '../../components/deals/DealCard';
import { useDeals } from '../../hooks/useDeals';
import { DEAL_STORES } from '../../lib/cheapShark';
import { PAGE_SEO, generateFAQSchema } from '../../constants/seo';

const SORT_OPTIONS = [
  { value: 'Deal Rating', label: 'Önerilen' },
  { value: 'Savings', label: 'En çok indirim' },
  { value: 'Price', label: 'En ucuz' },
  { value: 'Metacritic', label: 'En yüksek puan' },
];

const FAQ_ITEMS = [
  {
    question: 'İndirimli oyunlar nereden takip edilir?',
    answer:
      'Steam, Epic Games, GOG ve daha fazla mağazadaki indirimli oyunları tek sayfada takip edebilirsiniz. Listeyi mağazaya göre filtreleyebilir; en çok indirim, en ucuz veya en yüksek puana göre sıralayabilirsiniz.',
  },
  {
    question: 'İndirimli oyun fiyatları güncel mi?',
    answer:
      'Evet, fiyatlar CheapShark üzerinden anlık çekilir ve ABD doları ($) cinsindendir. Fiyat ve stok durumu mağazaya göre değişebilir.',
  },
  {
    question: 'Ücretsiz oyunları da görebilir miyim?',
    answer:
      'Evet. Tamamen bedava dağıtılan oyunlar için Bedava Oyunlar sayfamıza göz atın; indirimli oyunlar bu sayfada, ücretsiz kampanyalar ayrı sayfada listelenir.',
  },
];

const FAQ_SCHEMA = generateFAQSchema(FAQ_ITEMS);

function DealsPage() {
  const [storeID, setStoreID] = useState('');
  const [sortBy, setSortBy] = useState('Deal Rating');
  const { deals, loading, error, refetch } = useDeals({ storeID, sortBy });

  const breadcrumbs = [{ name: 'Oyun İndirimleri', url: null }];

  return (
    <div className="dl-page">
      <SEO
        title={PAGE_SEO.deals.title}
        description={PAGE_SEO.deals.description}
        keywords={PAGE_SEO.deals.keywords}
        url="/indirimler"
        structuredData={FAQ_SCHEMA}
        breadcrumbs={breadcrumbs}
      />

      <div className="dl-shell">
        <Breadcrumb items={breadcrumbs} className="dl-crumb" />

        <header className="dl-head">
          <span className="dl-head-icon" aria-hidden="true">
            <Tag size={18} />
          </span>
          <div className="min-w-0">
            <h1 className="dl-title">Oyun İndirimleri</h1>
            <p className="dl-sub">
              {loading
                ? 'İndirimler yükleniyor…'
                : `${deals.length} güncel fırsat · Steam, Epic, GOG ve daha fazlası`}
            </p>
          </div>
        </header>

        <div className="dl-toolbar">
          <div className="dl-stores" role="group" aria-label="Mağaza">
            {DEAL_STORES.map((store) => (
              <button
                key={store.id || 'all'}
                type="button"
                onClick={() => setStoreID(store.id)}
                aria-pressed={storeID === store.id}
                className={`dl-store${storeID === store.id ? ' is-active' : ''}`}
              >
                {store.label}
              </button>
            ))}
          </div>

          <label className="dl-sort">
            <span className="sr-only">Sıralama</span>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} aria-hidden="true" />
          </label>
        </div>

        {loading ? (
          <div className="dl-grid" aria-busy="true">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="dl-card dl-card--skeleton">
                <div className="dl-card-media" />
                <div className="dl-card-body">
                  <span className="dl-sk dl-sk--xs" />
                  <span className="dl-sk" />
                  <span className="dl-sk dl-sk--md" />
                  <span className="dl-sk dl-sk--price" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="dl-state">
            <p className="dl-state-title">İndirimler yüklenemedi</p>
            <p className="dl-state-text">{error}</p>
            <button type="button" onClick={refetch} className="dl-btn dl-btn--primary">
              <RefreshCw size={15} aria-hidden="true" />
              Tekrar dene
            </button>
          </div>
        ) : deals.length === 0 ? (
          <div className="dl-state">
            <span className="dl-head-icon" aria-hidden="true">
              <Tag size={18} />
            </span>
            <p className="dl-state-title">Bu filtreye uygun indirim bulunamadı</p>
            <p className="dl-state-text">Farklı bir mağaza veya sıralama deneyin.</p>
          </div>
        ) : (
          <div className="dl-grid">
            {deals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        )}

        <section className="dl-faq" aria-labelledby="deals-faq-title">
          <h2 id="deals-faq-title" className="dl-faq-title">
            Sık sorulan sorular
          </h2>
          <dl className="dl-faq-list">
            {FAQ_ITEMS.map((item) => (
              <div key={item.question} className="dl-faq-item">
                <dt>{item.question}</dt>
                <dd>{item.answer}</dd>
              </div>
            ))}
          </dl>
          <p className="dl-faq-note">
            Tamamen ücretsiz kampanyalar için{' '}
            <Link to="/ucretsiz-oyunlar">Bedava Oyunlar</Link> sayfasına bakın.
          </p>
        </section>

        <p className="dl-source">
          Fiyatlar ABD doları ($) cinsindendir. Kaynak:{' '}
          <a href="https://www.cheapshark.com" target="_blank" rel="noopener noreferrer">
            CheapShark
          </a>
          . Fiyat ve stok durumu mağazaya göre değişebilir.
        </p>
      </div>
    </div>
  );
}

export default DealsPage;
