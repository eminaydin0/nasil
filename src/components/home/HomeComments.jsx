import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { CARD_FALLBACK_IMAGE, handleImageFallback } from '../../constants/media';
import { coverSrc } from '../../lib/coverImage';
import { supabase } from '../../lib/supabase';
import GameLink from '../common/GameLink';
import './HomeComments.css';

const LIMIT = 6;

/**
 * Oyuncu yorumları. Yalnız admin panelinde "Ana Sayfada Göster" ile seçilenler çıkar;
 * seçili yorum yoksa bölüm hiç görünmez.
 */
export default function HomeComments() {
  const [comments, setComments] = useState([]);

  useEffect(() => {
    let live = true;
    supabase
      .from('comments')
      .select('id, author_name, content, rating, game:games(id, slug, name, category, image)')
      .eq('is_testimonial', true)
      .order('created_at', { ascending: false })
      .limit(LIMIT)
      .then(({ data, error }) => {
        if (error) console.error('Home comments load failed:', error);
        if (live) setComments((data || []).filter((c) => c.game?.slug && c.content?.trim()));
      });
    return () => {
      live = false;
    };
  }, []);

  if (comments.length === 0) return null;

  return (
    <section className="home-block" aria-labelledby="home-comments-title">
      <div className="home-block-head">
        <div>
          <p className="home-kicker">Yorumlar</p>
          <h2 id="home-comments-title">Oyuncular ne diyor?</h2>
        </div>
      </div>
      <ul className="hc-list">
        {comments.map((c) => (
          <li key={c.id} className="hc-item">
            {c.rating > 0 && (
              <span className="hc-stars" role="img" aria-label={`5 üzerinden ${c.rating} puan`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} size={14} className={n <= c.rating ? 'is-on' : ''} aria-hidden="true" />
                ))}
              </span>
            )}
            <p className="hc-text">{c.content.trim()}</p>
            <GameLink game={c.game} className="hc-from">
              <img
                src={coverSrc(c.game, 112) || CARD_FALLBACK_IMAGE}
                alt=""
                width="44"
                height="44"
                loading="lazy"
                decoding="async"
                onError={handleImageFallback}
              />
              <span>
                <strong>{c.author_name}</strong>
                <em>{c.game.name}</em>
              </span>
            </GameLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
