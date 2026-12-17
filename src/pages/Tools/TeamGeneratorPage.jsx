import ToolLayout from '../../components/layout/ToolLayout';
import TeamGenerator from '../../components/tools/TeamGenerator';

export default function TeamGeneratorPage() {
  return (
    <ToolLayout
      slug="takim-olusturucu"
      title="Takım Oluşturucu"
      description="İsimleri yaz, takımlar rastgele ve eşit dağılsın. Sonucu gruba at ya da skor tablosuna geçir."
    >
      <TeamGenerator />
    </ToolLayout>
  );
}
