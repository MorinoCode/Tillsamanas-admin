import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { AlertTriangle, ArrowUpRight, Clock3, Gavel, ShieldCheck } from '@/components/icons';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { errorMessage } from '@/lib/client-api';
import { formatDate, formatRelative } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { CommunityAnalytics, Stats } from '@/lib/types';
import { Card } from '@/components/ui/Card';
import { CommunityAnalyticsSection } from '@/components/CommunityAnalyticsSection';
import { ErrorState } from '@/components/ui/StateBlock';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  return { title: t('overview') };
}

function Stat({
  label,
  value,
  detail,
  href,
  tone,
}: {
  label: string;
  value: number;
  detail: string;
  href: string;
  tone?: 'danger' | 'brand';
}) {
  return (
    <Link
      href={href}
      className="admin-card group flex min-h-36 flex-col justify-between p-4 transition hover:-translate-y-0.5 hover:border-brand/40"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="admin-label mb-0">{label}</span>
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </div>
      <div>
        <p className={`mt-3 text-4xl font-semibold tracking-tight ${tone === 'danger' ? 'text-danger' : 'text-ink'}`}>
          {value}
        </p>
        <p className="mt-1 text-xs leading-5 text-muted">{detail}</p>
      </div>
    </Link>
  );
}

export default async function OverviewPage() {
  const { session } = await requireModerator();
  const t = await getTranslations('overview');
  const tErrors = await getTranslations('errors');
  const locale = await getLocale();
  let stats: Stats;
  let analytics: CommunityAnalytics | null = null;
  try {
    const result = await backendRequest('/stats', { token: session.token });
    stats = result.data as Stats;
  } catch (error) {
    const message = error instanceof AdminApiError ? errorMessage(error, tErrors) : t('loadFailed');
    return (
      <ErrorState
        message={message}
        retryHref={error instanceof AdminApiError && error.status === 401 ? '/login?expired=1' : '/overview'}
      />
    );
  }
  try {
    const analyticsResult = await backendRequest('/analytics', { token: session.token });
    if (analyticsResult?.data) analytics = analyticsResult.data as CommunityAnalytics;
  } catch {
    // Analytics is non-blocking so moderation queues remain accessible even if analytics fails.
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="admin-kicker">{t('kicker')}</p>
          <h1 className="admin-heading mt-1">{t('title')}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {t('signedInAs', { name: session.moderator.name })}
          </p>
        </div>
        <p className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-muted">
          {t('timezone')}
        </p>
      </div>

      <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label={t('pendingReports')}
          value={stats.pendingReports}
          detail={t('pendingReportsDetail')}
          href="/reports"
        />
        <Stat
          label={t('unread')}
          value={stats.unreadReports}
          detail={t('unreadDetail')}
          href="/reports?queue=unread"
        />
        <Stat
          label={t('overdue')}
          value={stats.overdueReports}
          detail={t('overdueDetail', { hours: stats.sla.firstResponseHours })}
          href="/reports?queue=overdue"
          tone={stats.overdueReports > 0 ? 'danger' : undefined}
        />
        <Stat
          label={t('urgent')}
          value={stats.urgentReports}
          detail={t('urgentDetail', { hours: stats.sla.urgentHours })}
          href="/reports?queue=urgent"
          tone={stats.urgentReports > 0 ? 'danger' : undefined}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="admin-kicker">{t('queuesKicker')}</p>
              <h2 className="mt-1 text-xl font-semibold">{t('queuesTitle')}</h2>
            </div>
            <Clock3 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Link href="/reports" className="flex min-h-16 items-center justify-between rounded-lg border border-line bg-paper/60 px-4 py-3 hover:border-brand/40">
              <span>
                <span className="block text-sm font-bold">{t('reports')}</span>
                <span className="block text-xs text-muted">{t('reportsDetail')}</span>
              </span>
              <span className="text-xl font-semibold">{stats.pendingReports}</span>
            </Link>
            <Link href="/appeals" className="flex min-h-16 items-center justify-between rounded-lg border border-line bg-paper/60 px-4 py-3 hover:border-brand/40">
              <span>
                <span className="block text-sm font-bold">{t('appeals')}</span>
                <span className="block text-xs text-muted">{t('appealsDetail')}</span>
              </span>
              <span className="text-xl font-semibold">{stats.pendingAppeals}</span>
            </Link>
            <Link href="/host-reviews" className="flex min-h-16 items-center justify-between rounded-lg border border-line bg-paper/60 px-4 py-3 hover:border-brand/40">
              <span>
                <span className="block text-sm font-bold">{t('hostReviews')}</span>
                <span className="block text-xs text-muted">{t('hostReviewsDetail')}</span>
              </span>
              <span className="text-xl font-semibold">{stats.pendingHostReviews}</span>
            </Link>
            <Link href="/audit" className="flex min-h-16 items-center justify-between rounded-lg border border-line bg-paper/60 px-4 py-3 hover:border-brand/40">
              <span>
                <span className="block text-sm font-bold">{t('audit')}</span>
                <span className="block text-xs text-muted">{t('auditDetail')}</span>
              </span>
              <span className="text-xl font-semibold">→</span>
            </Link>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="admin-kicker">{t('onCallKicker')}</p>
              <h2 className="mt-1 text-xl font-semibold">{t('onCallTitle')}</h2>
            </div>
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="admin-label">{t('owner')}</dt>
              <dd>{stats.sla.owner || t('notConfigured')}</dd>
            </div>
            <div>
              <dt className="admin-label">{t('backup')}</dt>
              <dd>{stats.sla.backup || t('notConfigured')}</dd>
            </div>
            <div>
              <dt className="admin-label">{t('escalation')}</dt>
              <dd className="break-all">{stats.sla.escalationEmail || t('notConfigured')}</dd>
            </div>
            <div>
              <dt className="admin-label">{t('targets')}</dt>
              <dd>
                {t('targetsValue', {
                  firstResponse: stats.sla.firstResponseHours,
                  urgent: stats.sla.urgentHours,
                })}
              </dd>
            </div>
          </dl>
          {stats.oldestPendingReportAt ? (
            <p className="mt-4 flex items-start gap-2 rounded-lg bg-saffron-soft/60 px-3 py-2 text-xs leading-5 text-[#7c3a06]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t('oldestUnread', {
                date: formatDate(stats.oldestPendingReportAt, locale),
                relative: formatRelative(stats.oldestPendingReportAt, locale),
              })}
            </p>
          ) : null}
        </Card>
      </div>

      {analytics ? <CommunityAnalyticsSection analytics={analytics} locale={locale} /> : null}

      <p className="mt-5 flex items-center gap-2 text-xs text-muted">
        <Gavel className="h-4 w-4" aria-hidden="true" />
        {t('footnote')}
      </p>
    </div>
  );
}
