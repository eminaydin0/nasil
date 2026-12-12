import { useMemo, useState } from 'react';
import { ChevronDown, CircleHelp } from 'lucide-react';
import SectionHead from './SectionHead';
import { buildGameFaqs } from '../../lib/seoEngine';

export default function FAQAccordion({ game }) {
  const faqs = useMemo(() => buildGameFaqs(game), [game]);
  const [openIndex, setOpenIndex] = useState(0);

  if (faqs.length === 0) return null;

  const toggle = (index) => setOpenIndex((current) => (current === index ? -1 : index));

  return (
    <section
      id="sik-sorulan-sorular"
      aria-labelledby="sss-baslik"
      itemScope
      itemType="https://schema.org/FAQPage"
      className="gd-card gd-section"
    >
      <SectionHead
        id="sss-baslik"
        icon={CircleHelp}
        title={`${game.name} hakkında en çok sorulanlar neler?`}
        subtitle={`${faqs.length} soru · en çok merak edilenler`}
      />

      <div className="gd-faq-list">
        {faqs.map((faq, index) => {
          const isOpen = openIndex === index;
          const panelId = `faq-panel-${index}`;
          const buttonId = `faq-button-${index}`;
          return (
            <div
              key={index}
              itemScope
              itemProp="mainEntity"
              itemType="https://schema.org/Question"
              className={`gd-faq-item${isOpen ? ' is-open' : ''}`}
            >
              <h3 className="m-0">
                <button
                  type="button"
                  id={buttonId}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggle(index)}
                  className="gd-faq-q"
                >
                  <span itemProp="name">{faq.question}</span>
                  <span className="gd-faq-chev" aria-hidden="true">
                    <ChevronDown size={16} />
                  </span>
                </button>
              </h3>

              <div className="gd-faq-panel">
                <div>
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    itemScope
                    itemProp="acceptedAnswer"
                    itemType="https://schema.org/Answer"
                  >
                    <p itemProp="text" className="gd-faq-a">{faq.answer}</p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
