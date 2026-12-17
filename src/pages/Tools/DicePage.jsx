import ToolLayout from '../../components/layout/ToolLayout';
import DiceRoller from '../../components/tools/DiceRoller';

export default function DicePage() {
  return (
    <ToolLayout
      slug="zar-at"
      title="Zar At"
      description="Bir ile altı arasında zar at. Masaya dokun, zarlar yuvarlansın; toplam ve son atışlar görünsün."
    >
      <DiceRoller />
    </ToolLayout>
  );
}
