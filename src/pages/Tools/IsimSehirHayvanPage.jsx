import ToolLayout from '../../components/layout/ToolLayout';
import IsimSehirHayvan from '../../components/tools/isim-sehir-hayvan/IsimSehirHayvan';

export default function IsimSehirHayvanPage() {
  return (
    <ToolLayout
      slug="isim-sehir-hayvan"
      title="İsim Şehir Hayvan"
      description="Harfi çek, cevapları telefondan yaz, puanı otomatik hesaplansın. Kâğıtla oynamak da serbest."
    >
      <IsimSehirHayvan />
    </ToolLayout>
  );
}
