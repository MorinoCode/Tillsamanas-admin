import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { formatDate, personName, shortId } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { ReportList, ReportQueue, ReportStatus } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState } from '@/components/ui/StateBlock';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reports' };

const queues: { value: ReportQueue; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'unread', label: 'Unread' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'overdue', label: 'Overdue' },
];

const statuses: { value: ReportStatus | 'ALL'; label: string }[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'REVIEWED', label: 'Reviewed' },
  { value: 'DISMISSED', label: 'Dismissed' },
  { value: 'ALL', label: 'All' },
];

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
  const params = await searchParams;
  const queue = queues.some((item) => item.value === params.queue)
    ? (params.queue as ReportQueue)
    : 'newest';
  const status = statuses.some((item) => item.value === params.status)
    ? (params.status as ReportStatus | 'ALL')
    : 'PENDING';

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
        message={error instanceof AdminApiError ? error.message : 'The report queue could not be loaded.'}
        retryHref="/reports"
      />
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="admin-kicker">Safety inbox</p>
          <h1 className="admin-heading mt-1">Reports</h1>
          <p className="mt-2 text-sm text-muted">
            {list.count} {list.count === 1 ? 'report' : 'reports'} in this page. The keyset cursor keeps new arrivals from
            moving the row you are reading.
          </p>
        </div>
        <Badge tone={queue === 'urgent' || queue === 'overdue' ? 'URGENT' : 'PENDING'}>{queue}</Badge>
      </div>

      <div className="mt-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2" aria-label="Report queue filter">
          <span className="admin-label mb-0 me-1">Queue</span>
          {queues.map((item) => (
            <Link
              key={item.value}
              href={hrefFor(item.value, status)}
              aria-current={queue === item.value ? 'page' : undefined}
              className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-bold ${
                queue === item.value
                  ? 'border-ink bg-ink text-paper'
                  : 'border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2" aria-label="Report status filter">
          <span className="admin-label mb-0 me-1">Status</span>
          {statuses.map((item) => (
            <Link
              key={item.value}
              href={hrefFor(queue, item.value)}
              aria-current={status === item.value ? 'page' : undefined}
              className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-bold ${
                status === item.value
                  ? 'border-brand bg-brand-soft text-[#0b5f59]'
                  : 'border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>

      <section className="admin-card mt-5 overflow-hidden">
        {list.data.length === 0 ? (
          <EmptyState title="No reports in this queue" body="A new report will appear here as soon as a member sends one." />
        ) : (
          <div className="admin-scroll relative overflow-x-auto">
            <table className="admin-table min-w-[52rem]">
              <caption className="sr-only">Reports in the {queue} queue with {status.toLowerCase()} status</caption>
              <thead>
                <tr>
                  <th scope="col">Created</th>
                  <th scope="col">Target</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Reporter</th>
                  <th scope="col">State</th>
                  <th scope="col"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((report) => (
                  <tr key={report.id}>
                    <td className="whitespace-nowrap">
                      <span className="block text-xs font-semibold">{formatDate(report.createdAt)}</span>
                      <span className="font-mono text-[10px] text-muted">{shortId(report.id)}</span>
                    </td>
                    <td>
                      <span className="block font-semibold">{report.targetType}</span>
                      <span className="font-mono text-[10px] text-muted">{shortId(report.targetId)}</span>
                    </td>
                    <td className="max-w-[16rem]">
                      <span className="line-clamp-2 text-sm">{report.reason}</span>
                    </td>
                    <td>
                      <span className="block text-sm">{personName(report.reporter)}</span>
                      <span className="block truncate text-[11px] text-muted">{report.reporter.email}</span>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone={report.status}>{report.status}</Badge>
                        {!report.readAt ? <Badge tone="UNREAD">Unread</Badge> : null}
                      </div>
                    </td>
                    <td>
                      <Link
                        href={`/reports/${report.id}`}
                        className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-brand"
                      >
                        Open <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
            Next page
          </Link>
        </div>
      ) : null}
    </div>
  );
}
