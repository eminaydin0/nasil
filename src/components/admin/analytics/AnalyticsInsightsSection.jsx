import { Lightbulb, Radio, Home, Gamepad2, MessageCircle } from 'lucide-react';
import { AdminTableWrap, AdminPagination } from '../adminUi';
import { usePagination } from '../usePagination';
import { getShare, getTotal } from './rankingUtils';
import { StatStrip, ShareBar, EmptyRow, SectionTitle, Note } from './analyticsUi';
import { fmt } from './format';

const PLATFORM_LABELS = {
  whatsapp: 'WhatsApp',
  twitter: 'Twitter / X',
  facebook: 'Facebook',
  telegram: 'Telegram',
  linkedin: 'LinkedIn',
  copy: 'Link Kopyala',
  bilinmeyen: 'Diğer',
};

export default function AnalyticsInsightsSection({ funnel, shareStats, liveVisitors }) {
  const shareTotal = getTotal(shareStats, 'count');
  const shareMax = shareStats[0]?.count || 1;
  const pager = usePagination(shareStats);

  const strip = [
    {
      label: 'Canlı ziyaretçi',
      icon: Radio,
      value: fmt(liveVisitors),
      sub: 'son 5 dakika',
      tone: liveVisitors > 0 ? 'green' : undefined,
    },
    { label: 'Huni · Ana sayfa', icon: Home, value: fmt(funnel.homeViews), sub: 'görüntülenme' },
    {
      label: 'Huni · Oyun görüntüleme',
      icon: Gamepad2,
      value: fmt(funnel.gameViews),
      sub: funnel.homeToGame > 0 ? `ana sayfadan %${funnel.homeToGame} dönüşüm` : 'dönüşüm yok',
    },
    {
      label: 'Huni · Yorum',
      icon: MessageCircle,
      value: fmt(funnel.comments),
      sub: funnel.gameToComment > 0 ? `oyundan %${funnel.gameToComment} dönüşüm` : 'dönüşüm yok',
    },
  ];

  return (
    <div className="space-y-4">
      <StatStrip items={strip} />

      <div>
        <SectionTitle title="Paylaşım platformları" description="Hangi platformda ne kadar paylaşıldı">
          {shareTotal > 0 && (
            <span className="text-xs text-warm-500">
              Toplam <strong className="tabular-nums text-charcoal-900">{fmt(shareTotal)}</strong>
            </span>
          )}
        </SectionTitle>
        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          <table>
            <thead>
              <tr>
                <th>Platform</th>
                <th className="!text-right">Paylaşım</th>
                <th className="w-56">Pay</th>
              </tr>
            </thead>
            <tbody>
              {pager.items.length ? (
                pager.items.map((item) => (
                  <tr key={item.platform}>
                    <td className="font-semibold">{PLATFORM_LABELS[item.platform] || item.platform}</td>
                    <td className="text-right font-bold tabular-nums">{fmt(item.count)}</td>
                    <td>
                      <ShareBar value={item.count} max={shareMax} share={getShare(item.count, shareTotal)} />
                    </td>
                  </tr>
                ))
              ) : (
                <EmptyRow colSpan={3}>Henüz paylaşım verisi yok</EmptyRow>
              )}
            </tbody>
          </table>
        </AdminTableWrap>
      </div>

      <Note icon={Lightbulb}>
        Huni düşükse oyun detay sayfalarına yönlendirme ve yorum teşviklerini güçlendirmeyi düşünün. Arama listesi hangi
        oyunların eksik olduğunu gösterebilir.
      </Note>
    </div>
  );
}
