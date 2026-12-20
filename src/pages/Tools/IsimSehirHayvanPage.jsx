import { Link } from 'react-router-dom';
import ToolLayout from '../../components/layout/ToolLayout';
import IsimSehirHayvan from '../../components/tools/isim-sehir-hayvan/IsimSehirHayvan';
import { ANSWERS_PATH, ANSWER_LETTERS, answerPath } from '../../lib/ishAnswers';

/** Oyunun altında harf harf cevap sayfalarına geçiş: kullanıcıya da arama motoruna da yol. */
function AnswerLetters() {
  return (
    <section>
      <h2>Harf çıktı, aklına gelmedi mi?</h2>
      <nav className="ishc-strip" aria-label="Harf harf cevaplar">
        {ANSWER_LETTERS.map((l) => (
          <Link key={l} to={answerPath(l)} className="tk-tile ishc-letter" aria-label={`${l} ile başlayan isim, şehir, hayvan`}>
            {l}
          </Link>
        ))}
      </nav>
      <Link to={ANSWERS_PATH} className="tk-btn tk-btn--quiet">
        Bütün cevaplar, harf harf
      </Link>
    </section>
  );
}

export default function IsimSehirHayvanPage() {
  return (
    <ToolLayout
      slug="isim-sehir-hayvan"
      title="İsim Şehir Hayvan Online"
      description="İsim şehir hayvanı arkadaşlarınla online oyna: bağlantıyı gruba at, herkes telefonundan yazsın, puan kendiliğinden hesaplansın."
      extra={<AnswerLetters />}
    >
      <IsimSehirHayvan />
    </ToolLayout>
  );
}
