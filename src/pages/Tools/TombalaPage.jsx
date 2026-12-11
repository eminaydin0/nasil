import { useEffect } from 'react';
import { Ticket } from 'lucide-react';
import Tombala from '../../components/tools/tombala/Tombala';
import ToolLayout from '../../components/layout/ToolLayout';
import { ToolSeoArticle, getToolLanding } from '../../components/tools/ToolSeoArticle';

const landing = getToolLanding('tombala');

export default function TombalaPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <ToolLayout
      title="Tombala"
      description="Online tombala torbası, yazdırılabilir tombala kartı ve telefonda dijital kart — yılbaşı masası için tek sayfa."
      icon={Ticket}
      badge="Yılbaşı"
      seoTitle={landing?.seoTitle}
      seoDescription={landing?.seoDescription}
      seoUrl="/araclar/tombala"
      seoContent={<ToolSeoArticle slug="tombala" />}
      faqItems={landing?.faqs || []}
    >
      <Tombala />
    </ToolLayout>
  );
}
