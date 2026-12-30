import { useEffect, useMemo } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SEO from '../../components/common/SEO';
import Breadcrumb from '../../components/common/Breadcrumb';
import GameToc from '../../components/game/GameToc';
import GuideNav from '../../components/game/GuideNav';
import GuideSections from '../../components/game/GuideSections';
import SectionHead from '../../components/game/SectionHead';
import ErrorPage from '../ErrorPage';
import { getGuidePage, guideNav, guidePath } from '../../content/gameGuides';
import { guideBreadcrumbs, guideNextLinks, guideStructuredData } from '../../lib/gameGuideHtml';

/** Oyunun alt sayfası: /oyun/batak/puanlama gibi. İçerik koddan gelir, veritabanı beklenmez. */
export default function GameGuide() {
  const { slug, topic } = useParams();
  const fromGuideBar = Boolean(useLocation().state?.guideBar);
  const page = getGuidePage(slug, topic);
  const toc = useMemo(
    () => (page ? [...page.sections.map((s) => ({ id: s.id, name: s.title })), { id: 'sik-sorulan-sorular', name: 'Sık sorulanlar' }] : []),
    [page]
  );

  useEffect(() => {
    if (!fromGuideBar) window.scrollTo(0, 0);
  }, [slug, topic, fromGuideBar]);

  if (!page) return <ErrorPage status={404} url={`/oyun/${slug}/${topic}`} />;

  return (
    <div className="gd-page gd-page--guide" data-guide-page={guidePath(slug, topic)}>
      <SEO
        title={page.seoTitle}
        description={page.description}
        url={guidePath(slug, topic)}
        type="article"
        structuredData={guideStructuredData(slug, page)}
      />
      <div className="gd-shell">
        <Breadcrumb items={guideBreadcrumbs(slug, page)} className="gd-crumb" />
        <GuideNav nav={guideNav(slug, topic)} />
        <header className="gd-guide-head">
          <h1>{page.heading}</h1>
          <p>{page.intro}</p>
        </header>
        <div className="gd-layout">
        <main className="gd-main">
          <GuideSections sections={page.sections} />
          <section id="sik-sorulan-sorular" className="gd-card gd-section" aria-labelledby="sss-baslik">
            <SectionHead id="sss-baslik" title="Sık sorulan sorular" />
            <dl className="gd-guide-faq">
              {page.faqs.map((faq) => (
                <div key={faq.question}>
                  <dt>{faq.question}</dt>
                  <dd>{faq.answer}</dd>
                </div>
              ))}
            </dl>
          </section>
          <ul className="gd-guide-next">
            {guideNextLinks(slug).map((link) => (
              <li key={link.to}>
                <Link to={link.to} className="gd-tool-cta">
                  <span className="gd-tool-cta-body">
                    <strong>{link.label}</strong>
                    <span>{link.note}</span>
                  </span>
                  <span className="gd-tool-cta-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </main>
        <aside className="gd-aside hidden lg:flex">
          <GameToc sections={toc} variant="rail" />
        </aside>
        </div>
      </div>
    </div>
  );
}
