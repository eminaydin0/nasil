import ToolLayout from '../../components/layout/ToolLayout';
import IsimSehirHayvan from '../../components/tools/isim-sehir-hayvan/IsimSehirHayvan';

export default function IsimSehirHayvanPage() {
  return (
    <ToolLayout
      slug="isim-sehir-hayvan"
      title="İsim Şehir Hayvan Online"
      description="İsim şehir hayvanı arkadaşlarınla online oyna: bağlantıyı gruba at, herkes telefonundan yazsın, puan kendiliğinden hesaplansın."
    >
      <IsimSehirHayvan />
    </ToolLayout>
  );
}
