import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { errorMessage } from '@/lib/client-api';
import { formatDate, personName } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { HostReview } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState } from '@/components/ui/StateBlock';
import { HostReviewActions } from '@/components/host-reviews/HostReviewActions';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  return { title: t('hostReviews') };
}

export default async function HostReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { session } = await requireModerator();
  const t = await getTranslations('hostReviews');
  const tErrors = await getTranslations('errors');
  const tCommon = await getTranslations('common');
  const tStatuses = await getTranslations('statuses');
  const locale = await getLocale();

  const statusLabels = {
    PENDING: tStatuses('PENDING'),
    ALL: tStatuses('ALL'),
  } as const;
  const unknownMember = tCommon('unknownMember');

  const params = await searchParams;
  const status = params.status === 'ALL' ? 'ALL' : 'PENDING';
  let reviews: HostReview[];
  try {
    const result = await backendRequest(`/host-reviews?status=${status}`, { token: session.token });
    reviews = Array.isArray(result.data) ? (result.data as HostReview[]) : [];
  } catch (error) {
    return (
      <ErrorState
        message={error instanceof AdminApiError ? errorMessage(error, tErrors) : t('loadFailed')}
        retryHref="/host-reviews"
      />
    );
  }

  return (
    <div>
      <p className="admin-kicker">{t('kicker')}</p>
      <h1 className="admin-heading mt-1">{t('title')}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{t('intro')}</p>

      <div className="mt-5 flex gap-2">
        {(['PENDING', 'ALL'] as const).map((value) => (
          <Link
            key={value}
            href={`/host-reviews?status=${value}`}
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
        {reviews.length === 0 ? (
          <EmptyState title={t('emptyTitle')} body={t('emptyBody')} />
        ) : (
          <div className="admin-scroll relative overflow-x-auto">
            <table className="admin-table min-w-[54rem]">
              <caption className="sr-only">{t('caption')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('colRequested')}</th>
                  <th scope="col">{t('colMember')}</th>
                  <th scope="col">{t('colCity')}</th>
                  <th scope="col">{t('colNote')}</th>
                  <th scope="col">{t('colState')}</th>
                  <th scope="col">{t('colAction')}</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((review) => (
                  <tr key={review.id}>
                    <td className="whitespace-nowrap text-xs">{formatDate(review.createdAt, locale)}</td>
                    <td>
                      <span className="block text-sm font-semibold">{personName(review.user, unknownMember)}</span>
                      <span className="block text-[11px] text-muted">{review.user.email}</span>
                      {review.user.deletedAt ? <span className="block text-[11px] text-danger">{t('deleted')}</span> : null}
                    </td>
                    <td className="text-xs">{review.user.city || '—'}</td>
                    <td className="max-w-[18rem]">
                      <span className="line-clamp-3 text-xs leading-5 text-ink/80">{review.note || t('noNote')}</span>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone={review.status}>{tStatuses(review.status)}</Badge>
                        <Badge tone={review.user.isVerified ? 'APPROVED' : 'PENDING'}>
                          {review.user.isVerified ? t('verified') : t('notVerified')}
                        </Badge>
                        {review.user.canHostOverride ? <Badge tone="APPROVED">{t('canHost')}</Badge> : null}
                      </div>
                    </td>
                    <td>
                      {review.status === 'PENDING' ? (
                        <HostReviewActions reviewId={review.id} />
                      ) : (
                        <span className="text-xs text-muted">{formatDate(review.reviewedAt, locale)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
