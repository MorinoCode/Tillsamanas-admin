import Link from 'next/link';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { formatDate, personName } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { HostReview } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState } from '@/components/ui/StateBlock';
import { HostReviewActions } from '@/components/host-reviews/HostReviewActions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Host reviews' };

export default async function HostReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { session } = await requireModerator();
  const params = await searchParams;
  const status = params.status === 'ALL' ? 'ALL' : 'PENDING';
  let reviews: HostReview[];
  try {
    const result = await backendRequest(`/host-reviews?status=${status}`, { token: session.token });
    reviews = Array.isArray(result.data) ? (result.data as HostReview[]) : [];
  } catch (error) {
    return (
      <ErrorState
        message={error instanceof AdminApiError ? error.message : 'Host reviews could not be loaded.'}
        retryHref="/host-reviews"
      />
    );
  }

  return (
    <div>
      <p className="admin-kicker">Hosting access</p>
      <h1 className="admin-heading mt-1">Host reviews</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
        Approving grants hosting permission. Rejecting never removes a permission that an earlier decision granted.
      </p>

      <div className="mt-5 flex gap-2">
        {[
          { value: 'PENDING', label: 'Pending' },
          { value: 'ALL', label: 'All' },
        ].map((item) => (
          <Link
            key={item.value}
            href={`/host-reviews?status=${item.value}`}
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
        {reviews.length === 0 ? (
          <EmptyState title="No host requests" body="A member can ask for hosting from the profile settings." />
        ) : (
          <div className="admin-scroll relative overflow-x-auto">
            <table className="admin-table min-w-[54rem]">
              <caption className="sr-only">Host review requests</caption>
              <thead>
                <tr>
                  <th scope="col">Requested</th>
                  <th scope="col">Member</th>
                  <th scope="col">City</th>
                  <th scope="col">Note</th>
                  <th scope="col">State</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((review) => (
                  <tr key={review.id}>
                    <td className="whitespace-nowrap text-xs">{formatDate(review.createdAt)}</td>
                    <td>
                      <span className="block text-sm font-semibold">{personName(review.user)}</span>
                      <span className="block text-[11px] text-muted">{review.user.email}</span>
                      {review.user.deletedAt ? <span className="block text-[11px] text-danger">Deleted</span> : null}
                    </td>
                    <td className="text-xs">{review.user.city || '—'}</td>
                    <td className="max-w-[18rem]">
                      <span className="line-clamp-3 text-xs leading-5 text-ink/80">{review.note || 'No note'}</span>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone={review.status}>{review.status}</Badge>
                        <Badge tone={review.user.isVerified ? 'APPROVED' : 'PENDING'}>
                          {review.user.isVerified ? 'Verified' : 'Not verified'}
                        </Badge>
                        {review.user.canHostOverride ? <Badge tone="APPROVED">Can host</Badge> : null}
                      </div>
                    </td>
                    <td>
                      {review.status === 'PENDING' ? (
                        <HostReviewActions reviewId={review.id} />
                      ) : (
                        <span className="text-xs text-muted">{formatDate(review.reviewedAt)}</span>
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
