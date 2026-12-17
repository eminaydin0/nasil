import ToolLayout from '../../components/layout/ToolLayout';
import Scorepad from '../../components/tools/scorepad/Scorepad';

export default function ScoreBoardPage() {
  return (
    <ToolLayout
      slug="skor-tablosu"
      title="Skor Tablosu"
      description="Her oyun için skor tablosu: artı eksiyle ya da tur tur puan yaz, sonucu paylaş."
    >
      <Scorepad variant="skor" />
    </ToolLayout>
  );
}
