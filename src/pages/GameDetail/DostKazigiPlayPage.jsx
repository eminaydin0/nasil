import SEO from '../../components/common/SEO';
import DostKazigi from '../../components/dost-kazigi/DostKazigi';
import { generateWebApplicationSchema } from '../../constants/seoKeywords';
import { GUIDE_PATH, PLAY_PATH, PLAY_SEO } from '../../lib/dostKazigi/guide';

export default function DostKazigiPlayPage() {
  return (
    <>
      <SEO
        title={PLAY_SEO.title}
        description={PLAY_SEO.description}
        keywords={PLAY_SEO.keywords}
        url={PLAY_PATH}
        structuredData={generateWebApplicationSchema({ name: 'Dost Kazığı', description: PLAY_SEO.description, url: PLAY_PATH })}
        breadcrumbs={[
          { name: 'Oyunlar', url: '/oyunlar' },
          { name: 'Dost Kazığı', url: GUIDE_PATH },
          { name: 'Oyna', url: null },
        ]}
      />
      <DostKazigi />
    </>
  );
}
