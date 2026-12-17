import ToolLayout from '../../components/layout/ToolLayout';
import DecisionWheel from '../../components/tools/DecisionWheel';

export default function DecisionWheelPage() {
  return (
    <ToolLayout
      slug="karar-carki"
      title="Karar Çarkı"
      description="Seçenekleri yaz, çarkı çevir. Kim başlasın, ceza ne olsun, hangi oyunu oynayalım?"
    >
      <DecisionWheel />
    </ToolLayout>
  );
}
