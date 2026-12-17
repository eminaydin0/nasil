import ToolLayout from '../../components/layout/ToolLayout';
import HalisahaGenerator from '../../components/tools/HalisahaGenerator';

export default function HalisahaPage() {
  return (
    <ToolLayout
      slug="halisaha-takim-olusturucu"
      title="Halı Saha Takım Oluşturucu"
      description="5v5'ten 11v11'e kadar hazır taktiklerle diziliş kurun, isim verin ve PNG indirin."
      flush
    >
      <HalisahaGenerator />
    </ToolLayout>
  );
}
