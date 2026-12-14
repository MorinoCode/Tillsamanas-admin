import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { formatDate, personName, shortId } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { AppealList, AppealStatus } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState } from '@/components/ui/StateBlock';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Appeals' };

const statuses: { value: AppealStatus | 'ALL'; label: string }[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'ALL', label: 'All' },
];

function hrefFor(status: string, cursor?: string | null): string {
  const params = new URLSearchParams({ status });
  if (cursor) params.set('cursor', cursor);
  return `/appeals?${params.toString()}`;
}

export default async function AppealsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; cursor?: string }>;
}) {
  const { session } = await requireModerator();
  const params = await searchParams;
  const status = statuses.some((item) => item.value === params.status)
    ? (params.status as AppealStatus | 'ALL')
    : 'PENDING';

  let list: AppealList;
  try {
    const query = new URLSearchParams({ status });
    if (params.cursor) query.set('cursor', params.cursor);
    const result = await backendRequest(`/appeals?${query.toString()}`, { token: session.token });
    list = {
      count: Number(result.count ?? 0),
      hasMore: Boolean(result.hasMore),
      nextCursor: typeof result.nextCursor === 'string' ? result.nextCursor : null,
      data: Array.isArray(result.data) ? (result.data as AppealList['data']) : [],
    };
  } catch (error) {
    return (
      <ErrorState
        message={error instanceof AdminApiError ? error.message : 'The appeal queue could not be loaded.'}
        retryHref="/appeals"
      />
    );
  }

  return (
    <div>
      <p className="admin-kicker">Suspension review</p>
      <h1 className="admin-heading mt-1">Appeals</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
        Suspended members submit these from the signed email link. Accepting lifts the current suspension; a stale appeal
        is refused.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2" aria-label="Appeal status filter">
        {statuses.map((item) => (
          <Link
            key={item.value}
            href={hrefFor(item.value)}
            aria-current={status === item.value ? 'page' : undefined}
            className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-bold ${
              status === item.value
                ? 'border-ink bg-ink text-paper'
                : 'border-line bg-surface text-muted hover:text-ink'
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>

      <section className="admin-card mt-4 overflow-hidden">
        {list.data.length === 0 ? (
          <EmptyState title="No appeals here" body="An appeal appears here after a suspended member writes one." />
        ) : (
          <div className="admin-scroll relative overflow-x-auto">
            <table className="admin-table min-w-[50rem]">
              <caption className="sr-only">Member appeals with {status.toLowerCase()} status</caption>
              <thead>
                <tr>
                  <th scope="col">Filed</th>
                  <th scope="col">Member</th>
                  <th scope="col">Suspension ends</th>
                  <th scope="col">State</th>
                  <th scope="col"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((appeal) => (
                  <tr key={appeal.id}>
                    <td>
                      <span className="block text-xs font-semibold">{formatDate(appeal.createdAt)}</span>
                      <span className="font-mono text-[10px] text-muted">{shortId(appeal.id)}</span>
                    </td>
                    <td>
                      <span className="block text-sm font-semibold">{personName(appeal.user)}</span>
                      <span className="block text-[11px] text-muted">{appeal.user.email}</span>
                    </td>
                    <td className="text-xs">{formatDate(appeal.suspendedUntil)}</td>
                    <td>
                      <Badge tone={appeal.status}>{appeal.status}</Badge>
                    </td>
                    <td>
                      <Link
                        href={`/appeals/${appeal.id}`}
                        className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-brand"
                      >
                        Review <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
          <Link href={hrefFor(status, list.nextCursor)} className="admin-btn-secondary">
            Next page
          </Link>
        </div>
      ) : null}
    </div>
  );
}
