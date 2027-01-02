import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import SEO from '../../components/common/SEO';
import ToolCard from '../../components/tools/ui/ToolCard';
import { activeGames } from '../../components/tools/ui/saved';
import TableFonts from '../../components/tools/ui/TableFonts';
import '../../components/tools/ui/toolkit.css';
import { PAGE_SEO, generateFAQSchema, SITE_CONFIG } from '../../constants/seo';
import { SITE_TOOLS, groupToolsByCategory } from '../../constants/tools';
import { TOOLS_HUB_FAQS } from '../../constants/toolLandingCopy';

const GROUPS = groupToolsByCategory();

export default function ToolsPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const resume = useMemo(
    () => activeGames().map((game) => ({ ...game, tool: SITE_TOOLS.find((tool) => tool.id === game.id) })),
    []
  );

  const structuredData = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: PAGE_SEO.tools.title,
        description: PAGE_SEO.tools.description,
        url: `${SITE_CONFIG.url}/araclar`,
        isPartOf: { '@type': 'WebSite', name: SITE_CONFIG.name, url: SITE_CONFIG.url },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: SITE_TOOLS.length,
          itemListElement: SITE_TOOLS.map((tool, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: tool.title,
            url: `${SITE_CONFIG.url}${tool.link}`,
            description: tool.description,
          })),
        },
      },
      generateFAQSchema(TOOLS_HUB_FAQS),
    ],
    []
  );

  return (
    <div className="tk-page min-h-screen overflow-x-clip">
      <TableFonts />
      <SEO
        title={PAGE_SEO.tools.title}
        description={PAGE_SEO.tools.description}
        keywords={PAGE_SEO.tools.keywords}
        url="/araclar"
        structuredData={structuredData}
        breadcrumbs={[{ name: 'Oyun Araçları', url: null }]}
      />

      <div className="tk-wrap">
        <header className="tk-head" style={{ margin: '0.5rem 0 1.25rem' }}>
          <h1>Oyun Araçları: Yazboz, Sayaç &amp; Takım</h1>
        </header>

        {resume.length ? (
          <div className="tk-resume">
            {resume.map(({ id, tool, detail }) => (
              <Link key={id} to={tool.link}>
                <span>
                  {tool.title}: devam et
                  <small>{detail}</small>
                </span>
                <ArrowRight size={20} aria-hidden />
              </Link>
            ))}
          </div>
        ) : null}

        {GROUPS.map((group, g) => (
          <section key={group.key} className="tk-hub-group">
            <h2>{group.label}</h2>
            <div className="tk-next">
              {group.items.map((tool) => (
                <ToolCard key={tool.id} tool={tool} eager={g === 0} />
              ))}
            </div>
          </section>
        ))}

        <section className="tk-below">
          <div className="tk-more">
            {TOOLS_HUB_FAQS.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
          <p className="tk-note">
            <Link to="/oyunlar" className="tk-link">
              Oyun kurallarına bak
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
