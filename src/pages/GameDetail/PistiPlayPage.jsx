import SEO from '../../components/common/SEO';
import Pisti from '../../components/pisti/Pisti';
import { generateWebApplicationSchema } from '../../constants/seoKeywords';
import { GUIDE_PATH, PLAY_PATH, PLAY_SEO } from '../../lib/pisti/guide';

export default function PistiPlayPage() {
  return (
    <>
      <SEO
        title={PLAY_SEO.title}
        description={PLAY_SEO.description}
        keywords={PLAY_SEO.keywords}
        url={PLAY_PATH}
        structuredData={generateWebApplicationSchema({ name: 'Pişti', description: PLAY_SEO.description, url: PLAY_PATH })}
        breadcrumbs={[
          { name: 'Oyunlar', url: '/oyunlar' },
          { name: 'Pişti', url: GUIDE_PATH },
          { name: 'Oyna', url: null },
        ]}
      />
      <Pisti />
    </>
  );
}
