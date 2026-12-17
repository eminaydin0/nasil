import ToolLayout from '../../components/layout/ToolLayout';
import SessizSinema from '../../components/tools/sessiz-sinema/SessizSinema';

export default function SessizSinemaPage() {
  return (
    <ToolLayout
      slug="sessiz-sinema"
      title="Sessiz Sinema Kelime Üretici"
      description="Film, dizi, kitap, şarkı, çizgi film ve atasözü kartları; süre ve takım puanı tek ekranda."
    >
      <SessizSinema />
    </ToolLayout>
  );
}
