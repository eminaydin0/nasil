import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Maximize2, Minimize2 } from 'lucide-react';
import SEO from '../common/SEO';
import ToolCard from '../tools/ui/ToolCard';
import TableFonts from '../tools/ui/TableFonts';
import '../tools/ui/toolkit.css';
import { buildToolSeoMeta, buildToolStructuredData } from '../../lib/seoEngine';
import { generateFAQSchema } from '../../constants/seo';
import { getRelatedTools } from '../../constants/tools';
import { TOOL_LANDING } from '../../constants/toolLandingCopy';

/**
 * Araç sayfası: önce araç, sonra üç adım, sonra akraba araçlar.
 * Uzun anlatım ve SSS kapalı başlıklar altında durur; metin HTML'de kaldığı için arama motoru okur.
 *
 * flush: aracın kendi tam genişlik arayüzü var (halı saha).
 * extra: adımlardan sonra, akraba araçlardan önce gösterilen araca özel bölüm.
 */
export default function ToolLayout({ slug, title, description, flush = false, extra = null, children }) {
  const url = `/araclar/${slug}`;
  const landing = TOOL_LANDING[slug];
  const stageRef = useRef(null);
  const nativeFullRef = useRef(false);
  const [full, setFull] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!full) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [full]);

  useEffect(() => {
    const onChange = () => {
      if (document.fullscreenElement || !nativeFullRef.current) return;
      nativeFullRef.current = false;
      setFull(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const enterFull = async () => {
    setFull(true);
    try {
      await stageRef.current.requestFullscreen();
      nativeFullRef.current = true;
    } catch {
      nativeFullRef.current = false; // iPhone: sayfa içi tam ekranla devam
    }
  };

  const exitFull = () => {
    setFull(false);
    nativeFullRef.current = false;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };

  const { toolSeo, structuredData } = useMemo(() => {
    const meta = {
      seoTitle: landing?.seoTitle,
      seoDescription: landing?.seoDescription,
      title,
      description,
      seoUrl: url,
    };
    const schema = buildToolStructuredData(url, meta);
    return {
      toolSeo: buildToolSeoMeta(url, meta),
      structuredData: [schema, landing?.faqs?.length ? generateFAQSchema(landing.faqs) : null].filter(Boolean),
    };
  }, [url, landing, title, description]);

  const exitButton = (
    <button type="button" className={`tk-btn${flush ? '' : ' tk-full-exit'}`} onClick={exitFull}>
      <Minimize2 size={17} aria-hidden />
      Küçült
    </button>
  );

  return (
    <div className="tk-page min-h-screen overflow-x-clip" data-tool={slug}>
      <TableFonts />
      <SEO
        title={toolSeo.title}
        description={toolSeo.description}
        keywords={toolSeo.keywords}
        url={toolSeo.url}
        structuredData={structuredData}
        breadcrumbs={[
          { name: 'Oyun Araçları', url: '/araclar' },
          { name: title, url: null },
        ]}
      />

      <div className="tk-wrap">
        <header className="tk-head">
          <Link to="/araclar" className="tk-iconbtn" aria-label="Bütün araçlar">
            <ArrowLeft size={20} aria-hidden />
          </Link>
          <h1>{title}</h1>
          <button type="button" className="tk-iconbtn" onClick={enterFull} aria-label="Tam ekran">
            <Maximize2 size={18} aria-hidden />
          </button>
        </header>

        <div
          ref={stageRef}
          className={`tk-stage${flush ? ' tk-stage--flush' : ''}${full ? ' tk-stage--full' : ''}${full && flush ? ' tool-stage--full' : ''}`}
        >
          {full ? flush ? <div className="tool-stage-bar">{exitButton}</div> : exitButton : null}
          <div className={`tk-stage-body${flush ? ' tool-stage-body' : ''}`}>{children}</div>
        </div>

        {landing?.steps?.length ? (
          <ol className="tk-steps" aria-label="Nasıl kullanılır">
            {landing.steps.map((step, i) => (
              <li key={step}>
                <span className="tk-tile" aria-hidden>
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        ) : null}

        <div className="tk-below">
          {extra}
          <section>
            <h2>Aynı masada işine yarar</h2>
            <div className="tk-next">
              {getRelatedTools(url).map((tool) => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          </section>

          {landing ? (
            <section className="tk-more">
              <h2 className="sr-only">Merak edilenler</h2>
              <details>
                <summary>{landing.h2}</summary>
                {landing.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 48)}>{paragraph}</p>
                ))}
                <p>
                  {landing.related.map((item, i) => (
                    <span key={item.to}>
                      {i > 0 ? ' · ' : 'İlgili: '}
                      <Link to={item.to}>{item.label}</Link>
                    </span>
                  ))}
                </p>
              </details>
              {landing.faqs.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}</summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
