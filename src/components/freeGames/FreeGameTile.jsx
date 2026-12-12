import { ArrowUpRight, Clock } from 'lucide-react';
import {
  formatGiveawayEndDate,
  formatGiveawayCountdown,
  formatWorth,
  parseGiveawayPlatforms,
  isGiveawayExpired,
} from '../../lib/gamerPower';
import { CARD_FALLBACK_IMAGE, handleImageFallback } from '../../constants/media';

function cleanTitle(title) {
  return String(title || '').replace(/\s*\(?giveaway\)?\s*$/i, '').trim() || title;
}

/** Bedava Oyunlar sayfası kartı — İndirimler kartıyla aynı yapı */
export default function FreeGameTile({ game }) {
  const worthLabel = formatWorth(game.worth);
  const showWorth = worthLabel !== 'Ücretsiz';
  const platforms = parseGiveawayPlatforms(game.platform);
  const countdown = formatGiveawayCountdown(game.endDate);
  const hasEnd = game.endDate && game.endDate !== 'N/A' && !Number.isNaN(new Date(game.endDate).getTime());
  const endLabel = hasEnd ? formatGiveawayEndDate(game.endDate) : '';
  const expired = isGiveawayExpired(game.endDate);
  let timeLabel = 'Süre sınırı yok';
  if (expired) timeLabel = 'Bitmiş olabilir';
  else if (hasEnd) timeLabel = countdown.label;
  const title = cleanTitle(game.title);

  return (
    <a
      href={game.url}
      target="_blank"
      rel="noopener noreferrer"
      className="dl-card"
      aria-label={`${title} — ücretsiz al`}
    >
      <div className="dl-card-media fg-media">
        <img
          src={game.image || CARD_FALLBACK_IMAGE}
          alt=""
          width="640"
          height="360"
          loading="lazy"
          decoding="async"
          onError={handleImageFallback}
        />
        <span className="dl-card-off">Ücretsiz</span>
      </div>

      <div className="dl-card-body">
        <p className="dl-card-store" lang="en" title={platforms.join(', ')}>
          {platforms.join(' · ')}
        </p>
        <h3 className="dl-card-title" title={game.title}>
          {title}
        </h3>

        <div className="dl-card-foot">
          <div className="dl-card-price">
            {showWorth ? <s>{worthLabel}</s> : <span className="fg-spacer" aria-hidden="true" />}
            <span
              className={`fg-time${expired ? ' is-muted' : countdown.urgent ? ' is-urgent' : ''}`}
              title={endLabel || undefined}
            >
              <Clock size={13} aria-hidden="true" />
              {timeLabel}
            </span>
          </div>
          <span className="dl-card-go">
            Oyunu kap
            <ArrowUpRight size={14} aria-hidden="true" />
          </span>
        </div>
      </div>
    </a>
  );
}
