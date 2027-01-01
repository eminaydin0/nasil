import SEO from '../../components/common/SEO';
import Satranc from '../../components/satranc/Satranc';
import { generateWebApplicationSchema } from '../../constants/seoKeywords';
import { GUIDE_PATH, PLAY_PATH, PLAY_SEO } from '../../lib/satranc/guide';

export default function SatrancPlayPage() {
  return (
    <>
      <SEO
        title={PLAY_SEO.title}
        description={PLAY_SEO.description}
        keywords={PLAY_SEO.keywords}
        url={PLAY_PATH}
        structuredData={generateWebApplicationSchema({ name: 'Satranç', description: PLAY_SEO.description, url: PLAY_PATH })}
        breadcrumbs={[
          { name: 'Oyunlar', url: '/oyunlar' },
          { name: 'Satranç', url: GUIDE_PATH },
          { name: 'Oyna', url: null },
        ]}
      />
      <Satranc />
    </>
  );
}
