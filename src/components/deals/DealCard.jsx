import { ArrowUpRight, Star } from 'lucide-react';
import { formatUsd } from '../../lib/cheapShark';
import { CARD_FALLBACK_IMAGE, handleImageFallback } from '../../constants/media';

function DealCard({ deal }) {
  const imageSrc = deal.image || deal.thumb || CARD_FALLBACK_IMAGE;
  const hasSteam = deal.steamRatingPercent != null && deal.steamRatingPercent > 0;
  const hasMeta = deal.metacritic != null;
  const discounted = deal.normalPrice > deal.salePrice;

  return (
    <a
      href={deal.url}
      target="_blank"
      rel="noopener noreferrer"
      className="dl-card"
      aria-label={`${deal.title} — ${deal.storeName} mağazasında indirime git`}
    >
      <div className="dl-card-media">
        <img
          src={imageSrc}
          alt=""
          width="460"
          height="215"
          loading="lazy"
          decoding="async"
          onError={handleImageFallback}
        />
        {deal.savings > 0 && <span className="dl-card-off">-%{deal.savings}</span>}
      </div>

      <div className="dl-card-body">
        <p className="dl-card-store" lang="en">{deal.storeName}</p>
        <h3 className="dl-card-title" title={deal.title}>
          {deal.title}
        </h3>

        <div className="dl-card-scores">
          {hasSteam && (
            <span className="dl-score" title={deal.steamRatingText || 'Steam değerlendirmesi'}>
              <Star size={11} aria-hidden="true" />%{deal.steamRatingPercent} Steam
            </span>
          )}
          {hasMeta && <span className="dl-score">Metacritic {deal.metacritic}</span>}
        </div>

        <div className="dl-card-foot">
          <div className="dl-card-price">
            {discounted && <s>{formatUsd(deal.normalPrice)}</s>}
            <strong>{deal.salePrice === 0 ? 'Ücretsiz' : formatUsd(deal.salePrice)}</strong>
          </div>
          <span className="dl-card-go">
            İndirime git
            <ArrowUpRight size={14} aria-hidden="true" />
          </span>
        </div>
      </div>
    </a>
  );
}

export default DealCard;
