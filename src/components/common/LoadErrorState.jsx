import { RefreshCw } from 'lucide-react';

/**
 * Veri geçici olarak alınamadığında gösterilir (ağ / sunucu hatası).
 * Bilerek <SEO> basmaz: sunucudan gelen prerender meta (index, canonical)
 * yerinde kalır. Aksi halde Googlebot render sırasında istek başarısız
 * olursa sağlam sayfayı noindex diye kaydeder.
 */
function LoadErrorState({ message = 'İçerik şu anda yüklenemedi.', onRetry }) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full text-center">
        <p className="text-warm-600 mb-6 leading-relaxed">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-orange-600 text-white rounded-xl font-semibold hover:bg-orange-700 transition-colors shadow-md"
          >
            <RefreshCw size={18} />
            Tekrar dene
          </button>
        )}
      </div>
    </div>
  );
}

export default LoadErrorState;
