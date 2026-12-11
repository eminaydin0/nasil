import { useEffect } from 'react';
import { Clapperboard } from 'lucide-react';
import SessizSinema from '../../components/tools/sessiz-sinema/SessizSinema';
import ToolLayout from '../../components/layout/ToolLayout';
import { ToolSeoArticle, getToolLanding } from '../../components/tools/ToolSeoArticle';

const landing = getToolLanding('sessiz-sinema');

export default function SessizSinemaPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <ToolLayout
      title="Sessiz Sinema Kelime Üretici"
      description="Film, dizi, kitap, şarkı, çizgi film ve atasözü kartları; süre ve takım puanı tek ekranda."
      icon={Clapperboard}
      badge="Yeni"
      seoTitle={landing?.seoTitle}
      seoDescription={landing?.seoDescription}
      seoUrl="/araclar/sessiz-sinema"
      seoContent={<ToolSeoArticle slug="sessiz-sinema" />}
      faqItems={landing?.faqs || []}
    >
      <SessizSinema />
    </ToolLayout>
  );
}
