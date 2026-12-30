import { useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import {
  AnalyticsToolbar,
  AnalyticsOverviewSection,
  AnalyticsDailySection,
  AnalyticsVisitorsSection,
  AnalyticsTrendSection,
  AnalyticsPageViewsSection,
  AnalyticsTopGamesSection,
  AnalyticsSearchSection,
  AnalyticsInsightsSection,
  AnalyticsTrafficSection,
  useAnalyticsData,
} from '../analytics';

export default function AdminAnalyticsTab({ games }) {
  const [timeRange, setTimeRange] = useState('7days');
  const [activeSection, setActiveSection] = useState('overview');
  const [visitorPage, setVisitorPage] = useState(null);
  // Bir sayfaya tıklanınca o sayfaya girenler listelenir
  const openPage = (path) => {
    setVisitorPage(path);
    setActiveSection('visitors');
  };
  const goTo = (section) => {
    setVisitorPage(null);
    setActiveSection(section);
  };
  const { analytics, loading } = useAnalyticsData(games, timeRange);

  return (
    <div className="space-y-4">
      <AnalyticsToolbar
        timeRange={timeRange}
        onTimeRangeChange={setTimeRange}
        activeSection={activeSection}
        onSectionChange={goTo}
        analytics={analytics}
        loading={loading}
      />

      {loading ? (
        <div className="admin-card flex items-center justify-center gap-2 rounded-2xl border border-warm-200/70 bg-white py-16 text-[13px] text-warm-500">
          <Loader2 size={18} className="animate-spin text-orange-500" />
          Veriler yükleniyor…
        </div>
      ) : analytics.loadError ? (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
          <AlertTriangle size={16} className="shrink-0" />
          {analytics.loadError}
        </div>
      ) : (
        <>
          {activeSection === 'overview' && (
            <AnalyticsOverviewSection
              analytics={analytics}
              games={games}
              timeRange={timeRange}
              onNavigate={goTo}
              onOpenPage={openPage}
            />
          )}
          {activeSection === 'daily' && (
            <AnalyticsDailySection
              dailyStats={analytics.dailyStats}
              hourlyStats={analytics.hourlyStats}
              todayStats={analytics.todayStats}
              timeRange={timeRange}
            />
          )}
          {activeSection === 'visitors' && (
            <AnalyticsVisitorsSection
              sessions={analytics.sessions}
              games={games}
              page={visitorPage}
              onPageChange={setVisitorPage}
            />
          )}
          {activeSection === 'trends' && (
            <AnalyticsTrendSection
              chartData={analytics.chartData}
              timeRange={timeRange}
              comparison={analytics.comparison}
            />
          )}
          {activeSection === 'pages' && (
            <AnalyticsPageViewsSection pageViewStats={analytics.pageViewStats} games={games} onOpenPage={openPage} />
          )}
          {activeSection === 'games' && (
            <AnalyticsTopGamesSection topGames={analytics.topGames} />
          )}
          {activeSection === 'searches' && (
            <AnalyticsSearchSection searchStats={analytics.searchStats} />
          )}
          {activeSection === 'insights' && (
            <AnalyticsInsightsSection
              funnel={analytics.funnel}
              shareStats={analytics.shareStats}
              liveVisitors={analytics.liveVisitors}
            />
          )}
          {activeSection === 'traffic' && (
            <AnalyticsTrafficSection
              analytics={analytics}
              timeRange={timeRange}
              referrerStats={analytics.referrerStats}
            />
          )}
        </>
      )}
    </div>
  );
}
