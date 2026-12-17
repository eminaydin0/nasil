import ToolLayout from '../../components/layout/ToolLayout';
import Scorepad from '../../components/tools/scorepad/Scorepad';

export default function BatakPage() {
  return (
    <ToolLayout
      slug="batak-yazboz"
      title="Batak & King Yazboz"
      description="İhaleli, eşli, gömmeli batak ve king için el el yazboz. Toplam ve sıralama otomatik."
    >
      <Scorepad variant="batak" />
    </ToolLayout>
  );
}
