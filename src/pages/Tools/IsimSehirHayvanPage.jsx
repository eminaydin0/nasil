import { useEffect } from 'react';
import { MapPinned } from 'lucide-react';
import IsimSehirHayvan from '../../components/tools/isim-sehir-hayvan/IsimSehirHayvan';
import ToolLayout from '../../components/layout/ToolLayout';
import { ToolSeoArticle, getToolLanding } from '../../components/tools/ToolSeoArticle';

const landing = getToolLanding('isim-sehir-hayvan');

export default function IsimSehirHayvanPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <ToolLayout
      title="İsim Şehir Hayvan"
      description="Rastgele harf çek, süre tut, puanı yaz — boş oyun kâğıdını da yazdır."
      icon={MapPinned}
      badge="Yeni"
      seoTitle={landing?.seoTitle}
      seoDescription={landing?.seoDescription}
      seoUrl="/araclar/isim-sehir-hayvan"
      seoContent={<ToolSeoArticle slug="isim-sehir-hayvan" />}
      faqItems={landing?.faqs || []}
    >
      <IsimSehirHayvan />
    </ToolLayout>
  );
}
