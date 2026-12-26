import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowLeft } from '@/components/icons';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { errorMessage } from '@/lib/client-api';
import { formatDate, personName, shortId } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { Report } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/ui/StateBlock';
import { EvidenceViewer } from '@/components/reports/EvidenceViewer';
import { ReportActions } from '@/components/reports/ReportActions';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  return { title: t('reportDetail') };
}

export default async function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { session } = await requireModerator();
  const t = await getTranslations('reportDetail');
  const tErrors = await getTranslations('errors');
  const tCommon = await getTranslations('common');
  const tStatuses = await getTranslations('statuses');
  const tTargets = await getTranslations('targetTypes');
  const tReasons = await getTranslations('reasons');
  const locale = await getLocale();

  const statusLabels: Record<string, string> = {
    PENDING: tStatuses('PENDING'),
    REVIEWED: tStatuses('REVIEWED'),
    DISMISSED: tStatuses('DISMISSED'),
  };
  const targetLabels: Record<string, string> = {
    PROFILE: tTargets('PROFILE'),
    EVENT: tTargets('EVENT'),
    MESSAGE: tTargets('MESSAGE'),
  };
  const reasonLabels: Record<string, string> = {
    HARASSMENT: tReasons('HARASSMENT'),
    SPAM: tReasons('SPAM'),
    FAKE_PROFILE: tReasons('FAKE_PROFILE'),
    INAPPROPRIATE_CONTENT: tReasons('INAPPROPRIATE_CONTENT'),
    SAFETY_RISK: tReasons('SAFETY_RISK'),
    OTHER: tReasons('OTHER'),
  };
  const unknownMember = tCommon('unknownMember');

  const { id } = await params;
  let report: Report;
  try {
    const result = await backendRequest(`/reports/${id}`, { token: session.token });
    report = result.data as Report;
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    return (
      <ErrorState
        message={error instanceof AdminApiError ? errorMessage(error, tErrors) : t('loadFailed')}
        retryHref={`/reports/${id}`}
      />
    );
  }

  const statusLabel = statusLabels[report.status] ?? report.status;

  return (
    <div>
      <Link href="/reports" className="admin-link inline-flex items-center gap-1 text-xs">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t('back')}
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="admin-kicker">{t('kicker', { id: shortId(report.id) })}</p>
          <h1 className="admin-heading mt-1">{reasonLabels[report.reason] ?? report.reason}</h1>
          <p className="mt-2 text-sm text-muted">
            {t('opened', { date: formatDate(report.createdAt, locale) })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={report.status}>{statusLabel}</Badge>
          {!report.readAt ? (
            <Badge tone="UNREAD">{tCommon('unread')}</Badge>
          ) : (
            <Badge>{tCommon('read')}</Badge>
          )}
        </div>
      </div>

      <div className="mt-7 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <section className="admin-card p-5">
            <p className="admin-kicker">{t('whatReported')}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink/85">
              {report.details || t('noDetails')}
            </p>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="admin-label">{t('reporter')}</dt>
                <dd className="text-sm">{personName(report.reporter, unknownMember)}</dd>
                <dd className="break-all text-xs text-muted">{report.reporter.email}</dd>
              </div>
              <div>
                <dt className="admin-label">{t('target')}</dt>
                <dd className="text-sm">
                  {targetLabels[report.targetType] ?? report.targetType} ·{' '}
                  <span className="font-mono text-xs">{shortId(report.targetId)}</span>
                </dd>
                {report.targetUser ? (
                  <dd className="break-all text-xs text-muted">
                    {personName(report.targetUser, unknownMember)} · {report.targetUser.email}
                  </dd>
                ) : null}
              </div>
            </dl>
          </section>

          <section className="admin-card p-5">
            <p className="admin-kicker">{t('evidence')}</p>
            <h2 className="mt-1 text-lg font-semibold">{t('snapshotTitle')}</h2>
            <div className="mt-4">
              <EvidenceViewer reportId={report.id} />
            </div>
          </section>

          {report.status === 'PENDING' ? (
            <ReportActions report={report} />
          ) : (
            <section className="admin-card p-5">
              <p className="admin-kicker">{t('closed')}</p>
              <h2 className="mt-1 text-lg font-semibold">
                {t('closedStatus', { status: statusLabel.toLowerCase() })}
              </h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="admin-label">{t('resolvedAt')}</dt>
                  <dd className="text-sm">{formatDate(report.resolvedAt, locale)}</dd>
                </div>
                <div>
                  <dt className="admin-label">{t('resolvedBy')}</dt>
                  <dd className="break-all font-mono text-xs">{report.resolvedBy || '—'}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="admin-label">{t('resolutionNote')}</dt>
                  <dd className="whitespace-pre-wrap text-sm">{report.resolutionNote || '—'}</dd>
                </div>
              </dl>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <section className="admin-card p-5">
            <p className="admin-kicker">{t('timeline')}</p>
            <dl className="mt-3 space-y-4 text-sm">
              <div>
                <dt className="admin-label">{t('created')}</dt>
                <dd>{formatDate(report.createdAt, locale)}</dd>
              </div>
              <div>
                <dt className="admin-label">{t('read')}</dt>
                <dd>{formatDate(report.readAt, locale)}</dd>
              </div>
              <div>
                <dt className="admin-label">{t('resolved')}</dt>
                <dd>{formatDate(report.resolvedAt, locale)}</dd>
              </div>
            </dl>
          </section>
          <section className="admin-card p-5">
            <p className="admin-kicker">{t('privateIds')}</p>
            <dl className="mt-3 space-y-3 text-xs">
              <div>
                <dt className="admin-label">{t('report')}</dt>
                <dd className="break-all font-mono">{report.id}</dd>
              </div>
              <div>
                <dt className="admin-label">{t('target')}</dt>
                <dd className="break-all font-mono">{report.targetId}</dd>
              </div>
              {report.targetUserId ? (
                <div>
                  <dt className="admin-label">{t('member')}</dt>
                  <dd className="break-all font-mono">{report.targetUserId}</dd>
                </div>
              ) : null}
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
