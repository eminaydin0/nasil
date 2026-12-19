import { analyzeNewsSeo } from '../../lib/newsAlgorithm';

function NewsSeoPreview({ post }) {
  const analysis = analyzeNewsSeo(post);
  const title = post.seo_title || post.seoTitle || post.title || '';
  const description = post.seo_description || post.seoDescription || post.excerpt || '';
  const scoreColor =
    analysis.score >= 80
      ? 'text-emerald-700 bg-emerald-50 ring-emerald-600/15'
      : analysis.score >= 60
        ? 'text-amber-700 bg-amber-50 ring-amber-600/15'
        : 'text-rose-700 bg-rose-50 ring-rose-600/15';

  return (
    <div className="rounded-lg border border-warm-200 bg-[#faf9f7] p-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h4 className="text-xs font-semibold text-warm-700">Google önizlemesi</h4>
        <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums ring-1 ring-inset ${scoreColor}`}>
          SEO {analysis.score}/100
        </span>
      </div>

      <div className="rounded-md border border-warm-200 bg-white p-2.5">
        <p className="text-[11px] text-[#006621]">kuraline.xyz › haberler › {post.slug || '…'}</p>
        <p className="mt-0.5 truncate text-[15px] font-medium text-[#1a0dab]">{title || 'Başlık…'}</p>
        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-warm-600">
          {description || 'Meta açıklama burada görünür…'}
        </p>
      </div>

      <p className="mt-2 text-[11px] tabular-nums text-warm-500">
        Görünen başlık {analysis.titleLength}/60 · açıklama {analysis.descriptionLength}/160
      </p>

      {(analysis.issues.length > 0 || analysis.suggestions.length > 0) && (
        <ul className="mt-2 space-y-0.5 text-xs">
          {analysis.issues.map((issue) => (
            <li key={issue} className="text-rose-600">
              • {issue}
            </li>
          ))}
          {analysis.suggestions.map((s) => (
            <li key={s} className="text-amber-700">
              • {s}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default NewsSeoPreview;
