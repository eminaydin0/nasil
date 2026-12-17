import ToolLayout from '../../components/layout/ToolLayout';
import Scorepad from '../../components/tools/scorepad/Scorepad';

export default function OkeyPage() {
  return (
    <ToolLayout
      slug="okey-sayaci"
      title="Okey Puan Sayacı"
      description="Düşmeli okeyde kalan puanı tutar. Eli bitirene dokun, diğerlerinden 2 ya da 4 puan düşsün."
    >
      <Scorepad variant="okey" />
    </ToolLayout>
  );
}
