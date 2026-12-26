import type { CommunityAnalytics } from '@/lib/types';
import { Card } from '@/components/ui/Card';

export function CommunityAnalyticsSection({
  analytics,
  locale,
}: {
  analytics: CommunityAnalytics;
  locale: string;
}) {
  const isFa = locale === 'fa';
  const isSv = locale === 'sv';
  const maxWeekly = Math.max(1, ...analytics.weeklySignups.map((w) => w.count));

  return (
    <section className="mt-6 space-y-4">
      <div>
        <p className="admin-kicker">
          {isFa ? 'سلامت کامیونیتی' : isSv ? 'Gemenskapens hälsa' : 'Community Health'}
        </p>
        <h2 className="mt-1 text-xl font-semibold">
          {isFa ? 'آمار رشد و تعامل' : isSv ? 'Tillväxt och aktivitet' : 'Growth & Engagement Analytics'}
        </h2>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <span className="admin-label">
            {isFa ? 'میانگین تکمیل ظرفیت ایونت‌ها' : isSv ? 'Genomsnittlig beläggning' : 'Avg Event Fill Rate'}
          </span>
          <p className="mt-2 text-3xl font-semibold text-ink">
            {analytics.events.avgFillRatePercent}%
          </p>
          <p className="mt-1 text-xs text-muted">
            {isFa
              ? `${analytics.events.totalUpcoming} ایونت پیش‌رو`
              : isSv
                ? `${analytics.events.totalUpcoming} kommande evenemang`
                : `${analytics.events.totalUpcoming} upcoming events`}
          </p>
        </Card>

        <Card className="p-4">
          <span className="admin-label">
            {isFa ? 'نرخ لغو ۳۰ روز اخیر' : isSv ? 'Inställda (30 dagar)' : '30d Cancellation Rate'}
          </span>
          <p className="mt-2 text-3xl font-semibold text-ink">
            {analytics.events.cancellationRatePercent}%
          </p>
          <p className="mt-1 text-xs text-muted">
            {isFa
              ? 'نسبت ایونت‌های لغوشده به کل ایونت‌ها'
              : isSv
                ? 'Andel inställda evenemang'
                : 'Share of recent events cancelled'}
          </p>
        </Card>

        <Card className="p-4">
          <span className="admin-label">
            {isFa ? 'میانگین زمان پاسخ گزارش‌ها' : isSv ? 'Svarstid på anmälningar' : 'Avg Report Response'}
          </span>
          <p className="mt-2 text-3xl font-semibold text-ink">
            {analytics.reports.avgResponseHours}h
          </p>
          <p className="mt-1 text-xs text-muted">
            {isFa
              ? `${analytics.reports.resolvedLast30d} گزارش بررسی‌شده در ۳۰ روز`
              : isSv
                ? `${analytics.reports.resolvedLast30d} hanterade senaste 30 dagarna`
                : `${analytics.reports.resolvedLast30d} resolved in last 30d`}
          </p>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="p-5">
          <h3 className="text-sm font-bold text-ink">
            {isFa
              ? 'روند ثبت‌نام هفتگی (۸ هفته اخیر)'
              : isSv
                ? 'Nya medlemmar per vecka (8 veckor)'
                : 'Weekly Member Signups (Last 8 Weeks)'}
          </h3>
          <div className="mt-4 flex h-36 items-end gap-2">
            {analytics.weeklySignups.map((bucket) => {
              const pct = Math.max(6, Math.round((bucket.count / maxWeekly) * 100));
              return (
                <div key={bucket.weekStart} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[11px] font-semibold text-ink">{bucket.count}</span>
                  <div
                    className="w-full rounded-t-md bg-brand/85 transition-all"
                    style={{ height: `${pct}%` }}
                    title={`${bucket.weekStart}: ${bucket.count}`}
                  />
                  <span className="text-[10px] text-muted">{bucket.weekStart.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-bold text-ink">
            {isFa ? 'شهرهای فعال سوئد' : isSv ? 'Mest aktiva städer' : 'Most Active Swedish Cities'}
          </h3>
          <div className="mt-3 space-y-2 text-xs">
            {analytics.topCities.length === 0 ? (
              <p className="text-muted">
                {isFa ? 'داده‌ای ثبت نشده است.' : isSv ? 'Ingen data ännu.' : 'No city data yet.'}
              </p>
            ) : (
              analytics.topCities.map((row) => (
                <div
                  key={row.city}
                  className="flex items-center justify-between rounded-lg border border-line bg-paper/60 px-3 py-2"
                >
                  <span className="font-bold text-ink">{row.city}</span>
                  <span className="text-muted">
                    {row.members}{' '}
                    {isFa ? 'عضو' : isSv ? 'medlemmar' : 'members'} · {row.upcomingEvents}{' '}
                    {isFa ? 'ایونت' : isSv ? 'evenemang' : 'events'}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </section>
  );
}
