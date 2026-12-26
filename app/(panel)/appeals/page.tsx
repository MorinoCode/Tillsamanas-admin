import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowRight } from '@/components/icons';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { errorMessage } from '@/lib/client-api';
import { formatDate, personName, shortId } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { AppealList, AppealStatus } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState } from '@/components/ui/StateBlock';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  return { title: t('appeals') };
}

const statusOptions: (AppealStatus | 'ALL')[] = ['PENDING', 'ACCEPTED', 'REJECTED', 'ALL'];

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
  const t = await getTranslations('appeals');
  const tErrors = await getTranslations('errors');
  const tCommon = await getTranslations('common');
  const tStatuses = await getTranslations('statuses');
  const locale = await getLocale();

  const statusLabels: Record<AppealStatus | 'ALL', string> = {
    PENDING: tStatuses('PENDING'),
    ACCEPTED: tStatuses('ACCEPTED'),
    REJECTED: tStatuses('REJECTED'),
    ALL: tStatuses('ALL'),
  };
  const unknownMember = tCommon('unknownMember');

  const params = await searchParams;
  const status = statusOptions.includes(params.status as AppealStatus | 'ALL')
    ? (params.status as AppealStatus | 'ALL')
    : 'PENDING';
  const statusLabel = statusLabels[status];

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
        message={error instanceof AdminApiError ? errorMessage(error, tErrors) : t('loadFailed')}
        retryHref="/appeals"
      />
    );
  }

  return (
    <div>
      <p className="admin-kicker">{t('kicker')}</p>
      <h1 className="admin-heading mt-1">{t('title')}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{t('intro')}</p>

      <div className="mt-5 flex flex-wrap items-center gap-2" aria-label={t('filterLabel')}>
        {statusOptions.map((value) => (
          <Link
            key={value}
            href={hrefFor(value)}
            aria-current={status === value ? 'page' : undefined}
            className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-bold ${
              status === value
                ? 'border-ink bg-ink text-paper'
                : 'border-line bg-surface text-muted hover:text-ink'
            }`}
          >
            {statusLabels[value]}
          </Link>
        ))}
      </div>

      <section className="admin-card mt-4 overflow-hidden">
        {list.data.length === 0 ? (
          <EmptyState title={t('emptyTitle')} body={t('emptyBody')} />
        ) : (
          <div className="admin-scroll relative overflow-x-auto">
            <table className="admin-table min-w-[50rem]">
              <caption className="sr-only">
                {t('caption', { status: statusLabel.toLowerCase() })}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{t('colFiled')}</th>
                  <th scope="col">{t('colMember')}</th>
                  <th scope="col">{t('colSuspensionEnds')}</th>
                  <th scope="col">{t('colState')}</th>
                  <th scope="col"><span className="sr-only">{t('colOpen')}</span></th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((appeal) => (
                  <tr key={appeal.id}>
                    <td>
                      <span className="block text-xs font-semibold">{formatDate(appeal.createdAt, locale)}</span>
                      <span className="font-mono text-[10px] text-muted">{shortId(appeal.id)}</span>
                    </td>
                    <td>
                      <span className="block text-sm font-semibold">{personName(appeal.user, unknownMember)}</span>
                      <span className="block text-[11px] text-muted">{appeal.user.email}</span>
                    </td>
                    <td className="text-xs">{formatDate(appeal.suspendedUntil, locale)}</td>
                    <td>
                      <Badge tone={appeal.status}>{statusLabels[appeal.status]}</Badge>
                    </td>
                    <td>
                      <Link
                        href={`/appeals/${appeal.id}`}
                        className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-brand"
                      >
                        {t('review')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
            {tCommon('nextPage')}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
