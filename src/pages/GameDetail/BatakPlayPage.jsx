import SEO from '../../components/common/SEO';
import Batak from '../../components/batak/Batak';
import { generateWebApplicationSchema } from '../../constants/seoKeywords';
import { GUIDE_PATH, PLAY_PATH, PLAY_SEO } from '../../lib/batak/guide';

export default function BatakPlayPage() {
  return (
    <>
      <SEO
        title={PLAY_SEO.title}
        description={PLAY_SEO.description}
        keywords={PLAY_SEO.keywords}
        url={PLAY_PATH}
        structuredData={generateWebApplicationSchema({ name: 'Batak', description: PLAY_SEO.description, url: PLAY_PATH })}
        breadcrumbs={[
          { name: 'Oyunlar', url: '/oyunlar' },
          { name: 'Batak', url: GUIDE_PATH },
          { name: 'Oyna', url: null },
        ]}
      />
      <Batak />
    </>
  );
}
