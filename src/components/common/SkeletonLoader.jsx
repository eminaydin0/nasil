function SkeletonLoader({ type = 'game-detail', top = null }) {
  if (type === 'game-detail') {
    const bar = 'rounded-lg bg-warm-200';
    return (
      <div className={`gd-page${top ? ' gd-page--guide' : ' animate-pulse'}`} aria-busy="true" aria-label="Oyun yükleniyor">
        <div className="gd-shell">
          {top || <div className={`h-4 w-56 mb-5 ${bar}`} />}

          <div className="gd-hero">
            <div className="gd-hero-head">
              <div className="flex items-center gap-3 mb-4">
                <div className={`h-6 w-28 ${bar}`} />
                <div className={`h-4 w-32 ${bar}`} />
              </div>
              <div className={`h-10 w-4/5 mb-3 ${bar}`} />
              <div className={`h-10 w-3/5 mb-5 ${bar}`} />
              <div className={`h-4 w-full mb-2 ${bar}`} />
              <div className={`h-4 w-11/12 mb-2 ${bar}`} />
              <div className={`h-4 w-2/3 ${bar}`} />
            </div>
            <div className="gd-hero-media">
              <div className="gd-hero-figure" />
            </div>
          </div>

          <div className="gd-facts">
            <div className="gd-facts-grid">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="gd-fact">
                  <div className="gd-fact-icon" />
                  <div>
                    <div className={`h-2.5 w-16 mb-2 ${bar}`} />
                    <div className={`h-4 w-20 ${bar}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="gd-layout">
            <div className="gd-main">
              {[0, 1].map((i) => (
                <div key={i} className="gd-card">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="gd-section-icon" />
                    <div className={`h-6 w-1/2 ${bar}`} />
                  </div>
                  <div className={`h-4 w-full mb-2 ${bar}`} />
                  <div className={`h-4 w-11/12 mb-2 ${bar}`} />
                  <div className={`h-4 w-4/5 mb-2 ${bar}`} />
                  <div className={`h-4 w-2/3 ${bar}`} />
                </div>
              ))}
            </div>
            <div className="gd-aside">
              {[0, 1].map((i) => (
                <div key={i} className="gd-card gd-aside-card">
                  <div className={`h-4 w-32 mb-4 ${bar}`} />
                  {[0, 1, 2].map((j) => (
                    <div key={j} className="flex items-center gap-3 mb-3">
                      <div className="gd-row-thumb" />
                      <div className="flex-1">
                        <div className={`h-3.5 w-3/4 mb-1.5 ${bar}`} />
                        <div className={`h-3 w-1/2 ${bar}`} />
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }
  if (type === 'game-card') {
    return (
      <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-warm-100 animate-pulse">
        <div className="h-48 bg-warm-200"></div>
        <div className="p-4">
          <div className="h-4 w-20 bg-warm-200 rounded mb-2"></div>
          <div className="h-6 w-3/4 bg-warm-200 rounded mb-2"></div>
          <div className="h-3 w-full bg-warm-200 rounded mb-1"></div>
          <div className="h-3 w-5/6 bg-warm-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (type === 'category-grid') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="bg-white rounded-xl shadow-sm p-6 border border-warm-100">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-12 h-12 bg-warm-200 rounded-xl"></div>
              <div>
                <div className="h-5 w-24 bg-warm-200 rounded mb-2"></div>
                <div className="h-3 w-32 bg-warm-200 rounded"></div>
              </div>
            </div>
            <div className="h-16 bg-warm-200 rounded-lg"></div>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'home-hero') {
    return (
      <div className="h-[500px] w-full bg-charcoal-900 rounded-3xl shadow-2xl animate-pulse flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="h-12 w-64 bg-warm-700 rounded mx-auto"></div>
          <div className="h-6 w-96 bg-warm-700 rounded mx-auto"></div>
          <div className="h-10 w-32 bg-orange-600 rounded-lg mx-auto"></div>
        </div>
      </div>
    );
  }

  if (type === 'comment-list') {
    return (
      <div className="space-y-4 animate-pulse">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="bg-white rounded-lg p-4 border border-warm-100">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 bg-warm-200 rounded-full"></div>
              <div className="flex-1">
                <div className="h-4 w-24 bg-warm-200 rounded mb-2"></div>
                <div className="h-3 w-full bg-warm-200 rounded mb-1"></div>
                <div className="h-3 w-3/4 bg-warm-200 rounded"></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return null;
}

export default SkeletonLoader;
