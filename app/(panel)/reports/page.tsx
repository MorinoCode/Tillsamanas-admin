import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowRight } from '@/components/icons';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { errorMessage } from '@/lib/client-api';
import { formatDate, personName, shortId } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { ReportList, ReportQueue, ReportStatus } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState } from '@/components/ui/StateBlock';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  return { title: t('reports') };
}

const queueOptions: ReportQueue[] = ['newest', 'unread', 'urgent', 'overdue'];
const statusOptions: (ReportStatus | 'ALL')[] = ['PENDING', 'REVIEWED', 'DISMISSED', 'ALL'];

function hrefFor(queue: string, status: string, cursor?: string | null): string {
  const params = new URLSearchParams({ queue, status });
  if (cursor) params.set('cursor', cursor);
  return `/reports?${params.toString()}`;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ queue?: string; status?: string; cursor?: string }>;
}) {
  const { session } = await requireModerator();
  const t = await getTranslations('reports');
  const tErrors = await getTranslations('errors');
  const tCommon = await getTranslations('common');
  const tQueues = await getTranslations('queues');
  const tStatuses = await getTranslations('statuses');
  const tTargets = await getTranslations('targetTypes');
  const tReasons = await getTranslations('reasons');
  const locale = await getLocale();

  const queueLabels: Record<ReportQueue, string> = {
    newest: tQueues('newest'),
    unread: tQueues('unread'),
    urgent: tQueues('urgent'),
    overdue: tQueues('overdue'),
  };
  const statusLabels: Record<ReportStatus | 'ALL', string> = {
    PENDING: tStatuses('PENDING'),
    REVIEWED: tStatuses('REVIEWED'),
    DISMISSED: tStatuses('DISMISSED'),
    ALL: tStatuses('ALL'),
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

  const params = await searchParams;
  const queue = queueOptions.includes(params.queue as ReportQueue)
    ? (params.queue as ReportQueue)
    : 'newest';
  const status = statusOptions.includes(params.status as ReportStatus | 'ALL')
    ? (params.status as ReportStatus | 'ALL')
    : 'PENDING';
  const queueLabel = queueLabels[queue];
  const statusLabel = statusLabels[status];

  let list: ReportList;
  try {
    const query = new URLSearchParams({ queue, status });
    if (params.cursor) query.set('cursor', params.cursor);
    const result = await backendRequest(`/reports?${query.toString()}`, { token: session.token });
    list = {
      queue: result.queue as ReportQueue,
      count: Number(result.count ?? 0),
      hasMore: Boolean(result.hasMore),
      nextCursor: typeof result.nextCursor === 'string' ? result.nextCursor : null,
      data: Array.isArray(result.data) ? (result.data as ReportList['data']) : [],
    };
  } catch (error) {
    return (
      <ErrorState
        message={error instanceof AdminApiError ? errorMessage(error, tErrors) : t('loadFailed')}
        retryHref="/reports"
      />
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="admin-kicker">{t('kicker')}</p>
          <h1 className="admin-heading mt-1">{t('title')}</h1>
          <p className="mt-2 text-sm text-muted">{t('summary', { count: list.count })}</p>
        </div>
        <Badge tone={queue === 'urgent' || queue === 'overdue' ? 'URGENT' : 'PENDING'}>{queueLabel}</Badge>
      </div>

      <div className="mt-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2" aria-label={t('queueFilter')}>
          <span className="admin-label mb-0 me-1">{t('queue')}</span>
          {queueOptions.map((value) => (
            <Link
              key={value}
              href={hrefFor(value, status)}
              aria-current={queue === value ? 'page' : undefined}
              className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-bold ${
                queue === value
                  ? 'border-ink bg-ink text-paper'
                  : 'border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              {queueLabels[value]}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2" aria-label={t('statusFilter')}>
          <span className="admin-label mb-0 me-1">{t('status')}</span>
          {statusOptions.map((value) => (
            <Link
              key={value}
              href={hrefFor(queue, value)}
              aria-current={status === value ? 'page' : undefined}
              className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-bold ${
                status === value
                  ? 'border-brand bg-brand-soft text-[#0b5f59]'
                  : 'border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              {statusLabels[value]}
            </Link>
          ))}
        </div>
      </div>

      <section className="admin-card mt-5 overflow-hidden">
        {list.data.length === 0 ? (
          <EmptyState title={t('emptyTitle')} body={t('emptyBody')} />
        ) : (
          <div className="admin-scroll relative overflow-x-auto">
            <table className="admin-table min-w-[52rem]">
              <caption className="sr-only">
                {t('caption', { queue: queueLabel, status: statusLabel })}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{t('colCreated')}</th>
                  <th scope="col">{t('colTarget')}</th>
                  <th scope="col">{t('colReason')}</th>
                  <th scope="col">{t('colReporter')}</th>
                  <th scope="col">{t('colState')}</th>
                  <th scope="col"><span className="sr-only">{t('colOpen')}</span></th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((report) => (
                  <tr key={report.id}>
                    <td className="whitespace-nowrap">
                      <span className="block text-xs font-semibold">{formatDate(report.createdAt, locale)}</span>
                      <span className="font-mono text-[10px] text-muted">{shortId(report.id)}</span>
                    </td>
                    <td>
                      <span className="block font-semibold">{targetLabels[report.targetType] ?? report.targetType}</span>
                      <span className="font-mono text-[10px] text-muted">{shortId(report.targetId)}</span>
                    </td>
                    <td className="max-w-[16rem]">
                      <span className="line-clamp-2 text-sm">{reasonLabels[report.reason] ?? report.reason}</span>
                    </td>
                    <td>
                      <span className="block text-sm">{personName(report.reporter, tCommon('unknownMember'))}</span>
                      <span className="block truncate text-[11px] text-muted">{report.reporter.email}</span>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone={report.status}>{statusLabels[report.status]}</Badge>
                        {!report.readAt ? <Badge tone="UNREAD">{tCommon('unread')}</Badge> : null}
                      </div>
                    </td>
                    <td>
                      <Link
                        href={`/reports/${report.id}`}
                        className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-brand"
                      >
                        {t('open')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {list.hasMore && list.nextCursor ? (
        <div className="mt-5">
          <Link href={hrefFor(queue, status, list.nextCursor)} className="admin-btn-secondary">
            {tCommon('nextPage')}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
