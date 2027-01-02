import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Timer, Users } from 'lucide-react';
import SEO from '../../components/common/SEO';
import TableFonts from '../../components/tools/ui/TableFonts';
import '../../components/tools/ui/toolkit.css';
import { generateFAQSchema } from '../../constants/seo';
import { ISH_ANSWERS } from '../../data/ishAnswers';
import {
  ANSWERS_PATH,
  ANSWER_CATEGORIES,
  ANSWER_LETTERS,
  CITY_GROUPS,
  HUB_HEADING,
  HUB_TITLE,
  answerDescription,
  answerFaqs,
  answerHeading,
  answerIntro,
  answerPath,
  answerTips,
  answerTitle,
  answerTotal,
  answersOf,
  answersSlug,
  countOf,
  hubDescription,
  hubFaqs,
  hubIntro,
  letterFromSlug,
  quickAnswers,
} from '../../lib/ishAnswers';
import ErrorPage from '../ErrorPage';

const GAME_PATH = '/araclar/isim-sehir-hayvan';
const lower = (text) => text.toLocaleLowerCase('tr-TR');

/** Harf şeridi: bütün harfler, açık olan vurgulu. */
function LetterStrip({ current }) {
  return (
    <nav className="ishc-strip" aria-label="Harfler">
      {ANSWER_LETTERS.map((l) =>
        l === current ? (
          <span key={l} className="tk-tile ishc-letter is-now" aria-current="page">
            {l}
          </span>
        ) : (
          <Link key={l} to={answerPath(l)} className="tk-tile ishc-letter" aria-label={`${l} harfi cevapları`}>
            {l}
          </Link>
        )
      )}
    </nav>
  );
}

function PlayCta() {
  return (
    <div className="ishc-cta">
      <Link to={GAME_PATH} className="tk-btn tk-btn--main tk-btn--big">
        <Users size={18} aria-hidden />
        Arkadaşlarınla oyna
      </Link>
      <span>İndirme yok, üyelik yok. Bağlantıyı gruba at, herkes telefonundan yazsın.</span>
    </div>
  );
}

function Faqs({ faqs }) {
  return (
    <section className="tk-more ishc-faq">
      <h2>Sık sorulan sorular</h2>
      {faqs.map((item) => (
        <details key={item.question}>
          <summary>{item.question}</summary>
          <p>{item.answer}</p>
        </details>
      ))}
    </section>
  );
}

function Words({ words }) {
  return (
    <ul className="ishc-words">
      {words.map((w) => (
        <li key={w}>{w}</li>
      ))}
    </ul>
  );
}

function LetterPage({ letter }) {
  const groups = ISH_ANSWERS[letter] || {};
  const at = ANSWER_LETTERS.indexOf(letter);
  const prev = ANSWER_LETTERS[at - 1];
  const next = ANSWER_LETTERS[at + 1];
  const faqs = answerFaqs(letter, groups);
  const tips = answerTips(letter, groups, ISH_ANSWERS);
  const quick = quickAnswers(groups);
  const path = answerPath(letter);
  const structuredData = [generateFAQSchema(faqs)];

  return (
    <>
      <SEO
        title={answerTitle(letter)}
        description={answerDescription(letter, groups)}
        keywords={ANSWER_CATEGORIES.slice(0, 6)
          .map((c) => `${lower(letter)} ile başlayan ${c.plural}`)
          .concat(`isim şehir hayvan ${lower(letter)} harfi`)
          .join(', ')}
        url={path}
        structuredData={structuredData}
        breadcrumbs={[
          { name: 'Oyun Araçları', url: '/araclar' },
          { name: 'İsim Şehir Hayvan', url: GAME_PATH },
          { name: 'Cevaplar', url: ANSWERS_PATH },
          { name: `${letter} harfi`, url: null },
        ]}
      />
      <header className="tk-head">
        <Link to={ANSWERS_PATH} className="tk-iconbtn" aria-label="Bütün harfler">
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <h1>{answerHeading(letter)}</h1>
        <span className="tk-tile ishc-big" aria-hidden>
          {letter}
        </span>
      </header>
      <LetterStrip current={letter} />

      <div className="ishc-intro">
        {answerIntro(letter, groups).map((p) => (
          <p key={p.slice(0, 40)}>{p}</p>
        ))}
      </div>

      <nav className="ishc-toc" aria-label="Başlıklar">
        {ANSWER_CATEGORIES.filter((c) => countOf(groups, c.key)).map((c) => (
          <a key={c.key} href={`#${answersSlug(c)}`}>
            {c.label} <b>{countOf(groups, c.key)}</b>
          </a>
        ))}
      </nav>

      {quick.length ? (
        <section className="ishc-quick" aria-labelledby="ishc-quick">
          <h2 id="ishc-quick">
            <Timer size={18} aria-hidden /> Süre bitiyorsa: en kısa cevaplar
          </h2>
          <dl>
            {quick.map((q) => (
              <div key={q.label}>
                <dt>{q.label}</dt>
                <dd>{q.word}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {tips.length ? (
        <ul className="ishc-tips">
          {tips.map((t) => (
            <li key={t.slice(0, 40)}>{t}</li>
          ))}
        </ul>
      ) : null}

      <div className="ishc-cats">
        {ANSWER_CATEGORIES.map((c) => {
          const n = countOf(groups, c.key);
          if (!n && !c.main) return null;
          return (
            <section key={c.key} id={answersSlug(c)} className="ishc-cat">
              <h2>
                {letter} ile başlayan {c.plural} <small>{n}</small>
              </h2>
              {!n ? (
                <p className="tk-note">
                  Sözlükte {letter} ile başlayan {lower(c.label)} yok.
                </p>
              ) : c.key === 'sehir' ? (
                CITY_GROUPS.filter((g) => groups.sehir[g.key]?.length).map((g) => (
                  <div key={g.key} className="ishc-sub">
                    <h3>
                      {g.label} <small>{groups.sehir[g.key].length}</small>
                    </h3>
                    <Words words={groups.sehir[g.key]} />
                  </div>
                ))
              ) : (
                <Words words={answersOf(groups, c.key)} />
              )}
            </section>
          );
        })}
      </div>

      <PlayCta />
      <Faqs faqs={faqs} />

      <nav className="ishc-pager" aria-label="Önceki ve sonraki harf">
        {prev ? (
          <Link to={answerPath(prev)} className="tk-btn">
            <ArrowLeft size={17} aria-hidden /> {prev} harfi
          </Link>
        ) : (
          <span />
        )}
        <Link to={ANSWERS_PATH} className="tk-btn tk-btn--quiet">
          Bütün harfler
        </Link>
        {next ? (
          <Link to={answerPath(next)} className="tk-btn">
            {next} harfi <ArrowRight size={17} aria-hidden />
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </>
  );
}

function HubPage() {
  const faqs = hubFaqs(ISH_ANSWERS);
  const structuredData = [generateFAQSchema(faqs)];
  return (
    <>
      <SEO
        title={HUB_TITLE}
        description={hubDescription(ISH_ANSWERS)}
        keywords="isim şehir hayvan cevapları, isim şehir hayvan kelimeleri, harf harf isim şehir hayvan, isim şehir hayvan listesi, ile başlayan hayvanlar, ile başlayan şehirler"
        url={ANSWERS_PATH}
        structuredData={structuredData}
        breadcrumbs={[
          { name: 'Oyun Araçları', url: '/araclar' },
          { name: 'İsim Şehir Hayvan', url: GAME_PATH },
          { name: 'Cevaplar', url: null },
        ]}
      />
      <header className="tk-head">
        <Link to={GAME_PATH} className="tk-iconbtn" aria-label="İsim Şehir Hayvan oyununa dön">
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <h1>{HUB_HEADING}</h1>
      </header>
      <div className="ishc-intro">
        {hubIntro(ISH_ANSWERS).map((p) => (
          <p key={p.slice(0, 40)}>{p}</p>
        ))}
      </div>
      <ul className="ishc-grid" aria-label="Harfler">
        {ANSWER_LETTERS.map((l) => {
          const g = ISH_ANSWERS[l] || {};
          return (
            <li key={l}>
              <Link to={answerPath(l)} aria-label={`${l} harfi: ${answerTotal(g)} cevap`}>
                <span className="tk-tile" aria-hidden>
                  {l}
                </span>
                <span className="ishc-grid-n">{answerTotal(g)} cevap</span>
                <span className="ishc-grid-c">
                  {countOf(g, 'hayvan')} hayvan · {countOf(g, 'sehir')} şehir
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <PlayCta />
      <Faqs faqs={faqs} />
    </>
  );
}

/** /araclar/isim-sehir-hayvan/cevaplar ve /cevaplar/:harf */
export default function IshAnswersPage() {
  const { harf } = useParams();
  const letter = harf ? letterFromSlug(harf) : null;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [harf]);
  if (harf && !letter) return <ErrorPage status={404} />;
  return (
    <div className="tk-page min-h-screen overflow-x-clip">
      <TableFonts />
      <div className="tk-wrap ishc">{letter ? <LetterPage letter={letter} /> : <HubPage />}</div>
    </div>
  );
}
