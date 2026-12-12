import { Users, Gauge, Clock, CalendarDays, Printer, Download, HardDrive, Monitor } from 'lucide-react';
import { SITE_CONFIG } from '../../constants/seo';
import { formatPlayTime } from '../../lib/seoMeta';
import {
  isDigitalGameCategory,
  normalizeDigitalInfo,
  getActiveDownloads,
} from '../../constants/digitalGames';

function escapeHtml(value) {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function printGameRules(game) {
  const rules = Array.isArray(game.rules) ? game.rules : [];
  const tips = Array.isArray(game.tips) ? game.tips : [];
  const isDigital = isDigitalGameCategory(game.category);
  const rulesHeading = isDigital ? 'Nasıl Oynanır' : 'Oyun Kuralları';
  const rulesHtml = rules.map((rule) => `<li style="margin-bottom: 0.75rem; line-height: 1.5;">${escapeHtml(rule)}</li>`).join('');
  const tipsHtml = tips.map((tip) => `<li style="margin-bottom: 0.5rem;">${escapeHtml(tip)}</li>`).join('');

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(game.name)} - ${escapeHtml(rulesHeading)}</title>
  <style>
    body { font-family: 'Manrope', system-ui, sans-serif; max-width: 600px; margin: 2rem auto; padding: 0 1rem; color: #1c1917; }
    h1 { font-size: 1.75rem; margin-bottom: 0.5rem; letter-spacing: -0.02em; }
    .meta { font-size: 0.875rem; color: #78716c; margin-bottom: 1.5rem; }
    h2 { font-size: 1.25rem; margin-top: 1.75rem; margin-bottom: 0.75rem; letter-spacing: -0.015em; }
    ul, ol { padding-left: 1.25rem; margin: 0; }
    li { margin-bottom: 0.5rem; line-height: 1.55; }
    p { margin: 0 0 0.5rem; line-height: 1.55; }
    .footer { margin-top: 2rem; font-size: 0.75rem; color: #a8a29e; }
  </style>
</head>
<body>
  <h1>${escapeHtml(game.name)} Kuralı Ne</h1>
  <p class="meta">${escapeHtml(game.category)} · ${escapeHtml(game.players)} · ${escapeHtml(game.difficulty || '')}</p>
  <p>${escapeHtml(game.description || '')}</p>
  ${rules.length ? `<h2>${escapeHtml(rulesHeading)}</h2><ol>${rulesHtml}</ol>` : ''}
  ${tips.length ? `<h2>İpuçları</h2><ul>${tipsHtml}</ul>` : ''}
  <p class="footer">Kaynak: ${escapeHtml(SITE_CONFIG.url.replace('https://', ''))}</p>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);
}

function formatUpdated(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}

const DIFFICULTY_LEVEL = { Kolay: 1, Orta: 2, Zor: 3 };

function difficultyLevel(difficulty) {
  if (!difficulty) return null;
  const lower = String(difficulty).trim().toLowerCase();
  if (lower.includes('kolay') || lower === 'easy') return DIFFICULTY_LEVEL.Kolay;
  if (lower.includes('orta') || lower === 'medium') return DIFFICULTY_LEVEL.Orta;
  if (lower.includes('zor') || lower === 'hard') return DIFFICULTY_LEVEL.Zor;
  return null;
}

export default function GameInfo({ game }) {
  const isDigital = isDigitalGameCategory(game?.category);
  const digital = isDigital ? normalizeDigitalInfo(game.digitalInfo) : null;
  // Şeritte yalnızca ilk mağaza; tam liste dijital bölümde
  const downloads = digital ? getActiveDownloads(digital).slice(0, 1) : [];
  const duration = formatPlayTime(game.playTimeMinutes);
  const updated = formatUpdated(game.updatedAt);

  const facts = [
    game.players
      ? { key: 'players', icon: Users, label: isDigital ? 'Oyuncu / mod' : 'Oyuncu sayısı', value: game.players }
      : null,
    game.difficulty
      ? { key: 'difficulty', icon: Gauge, label: 'Zorluk', value: game.difficulty, level: difficultyLevel(game.difficulty) }
      : null,
    duration ? { key: 'duration', icon: Clock, label: 'Süre', value: duration } : null,
    digital?.platforms?.length
      ? { key: 'platform', icon: Monitor, label: 'Platform', value: digital.platforms.join(', ') }
      : null,
    digital?.fileSize?.trim()
      ? { key: 'size', icon: HardDrive, label: 'Dosya boyutu', value: digital.fileSize }
      : null,
    updated ? { key: 'updated', icon: CalendarDays, label: 'Son güncelleme', value: updated } : null,
  ].filter(Boolean);

  return (
    <section id="hizli-bilgi" className="gd-facts gd-section" aria-label="Hızlı bilgi">
      {facts.length > 0 && (
        <dl className="gd-facts-grid">
          {facts.map((fact) => {
            const Icon = fact.icon;
            return (
              <div key={fact.key} className="gd-fact">
                <span className="gd-fact-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div className="min-w-0">
                  <dt className="gd-fact-label">{fact.label}</dt>
                  <dd className="gd-fact-value" title={String(fact.value)}>
                    {fact.value}
                    {fact.level && (
                      <span className="gd-meter" aria-hidden="true">
                        {[1, 2, 3].map((n) => (
                          <i key={n} className={n <= fact.level ? 'is-on' : ''} />
                        ))}
                      </span>
                    )}
                  </dd>
                </div>
              </div>
            );
          })}
        </dl>
      )}

      <div className="gd-facts-actions">
        {downloads.map((item) => (
          <a
            key={`${item.label}-${item.url}`}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="gd-btn gd-btn--primary"
          >
            <Download size={16} aria-hidden="true" />
            {item.label || 'İndir'}
          </a>
        ))}
        <button type="button" className="gd-btn" onClick={() => printGameRules(game)}>
          <Printer size={16} aria-hidden="true" />
          {isDigital ? 'Rehberi Yazdır' : 'Kuralları Yazdır'}
        </button>
      </div>
    </section>
  );
}
