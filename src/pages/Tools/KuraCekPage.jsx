import ToolLayout from '../../components/layout/ToolLayout';
import KuraCek from '../../components/tools/KuraCek';

export default function KuraCekPage() {
  return (
    <ToolLayout
      slug="kura-cek"
      title="Kura Çekme"
      description="İsimleri ekle, kurayı çek. Çıkanı listeden düşür, birden çok kazanan seç, sonucu paylaş."
    >
      <KuraCek />
    </ToolLayout>
  );
}
