import SEO from '../../components/common/SEO';
import Masa from '../../components/masa/Masa';
import { generateWebApplicationSchema } from '../../constants/seoKeywords';
import { MASA_PATH, MASA_SEO } from '../../lib/masa';

export default function MasaPage() {
  return (
    <>
      <SEO
        title={MASA_SEO.title}
        description={MASA_SEO.description}
        keywords={MASA_SEO.keywords}
        url={MASA_PATH}
        structuredData={generateWebApplicationSchema({ name: 'Ortak Masa', description: MASA_SEO.description, url: MASA_PATH })}
        breadcrumbs={[{ name: 'Masa', url: null }]}
      />
      <Masa />
    </>
  );
}
