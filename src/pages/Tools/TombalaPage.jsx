import ToolLayout from '../../components/layout/ToolLayout';
import Tombala from '../../components/tools/tombala/Tombala';

export default function TombalaPage() {
  return (
    <ToolLayout
      slug="tombala"
      title="Tombala"
      description="Yazıcısız online tombala: kartlar dağıtılır, sayı çekilir, herkes kendi telefonundan oynar."
    >
      <Tombala />
    </ToolLayout>
  );
}
