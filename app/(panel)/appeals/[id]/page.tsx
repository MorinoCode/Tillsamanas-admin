import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { formatDate, personName, shortId } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { Appeal } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/ui/StateBlock';
import { AppealDecision } from '@/components/appeals/AppealDecision';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Appeal detail' };

export default async function AppealDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { session } = await requireModerator();
  const { id } = await params;
  let appeal: Appeal;
  try {
    const result = await backendRequest(`/appeals/${id}`, { token: session.token });
    appeal = result.data as Appeal;
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    return (
      <ErrorState
        message={error instanceof AdminApiError ? error.message : 'The appeal could not be loaded.'}
        retryHref={`/appeals/${id}`}
      />
    );
  }

  return (
    <div>
      <Link href="/appeals" className="admin-link inline-flex items-center gap-1 text-xs">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to appeals
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="admin-kicker">Appeal · {shortId(appeal.id)}</p>
          <h1 className="admin-heading mt-1">Review the suspension</h1>
        </div>
        <Badge tone={appeal.status}>{appeal.status}</Badge>
      </div>

      <div className="mt-7 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <section className="admin-card p-5">
            <p className="admin-kicker">Member statement</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink/85">{appeal.message}</p>
          </section>

          <section className="admin-card p-5">
            <p className="admin-kicker">Decision</p>
            <h2 className="mt-1 text-lg font-semibold">Accept or reject</h2>
            <div className="mt-4">
              <AppealDecision appeal={appeal} />
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="admin-card p-5">
            <p className="admin-kicker">Member</p>
            <p className="mt-2 font-semibold">{personName(appeal.user)}</p>
            <p className="break-all text-sm text-muted">{appeal.user.email}</p>
            {appeal.user.deletedAt ? <p className="mt-2 text-xs text-danger">Account deleted</p> : null}
          </section>
          <section className="admin-card p-5">
            <p className="admin-kicker">Suspension snapshot</p>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="admin-label">Reason</dt>
                <dd className="whitespace-pre-wrap">{appeal.suspensionReason}</dd>
              </div>
              <div>
                <dt className="admin-label">Ends</dt>
                <dd>{formatDate(appeal.suspendedUntil)}</dd>
              </div>
              <div>
                <dt className="admin-label">Filed</dt>
                <dd>{formatDate(appeal.createdAt)}</dd>
              </div>
              <div>
                <dt className="admin-label">Decided</dt>
                <dd>{formatDate(appeal.decidedAt)}</dd>
              </div>
              <div>
                <dt className="admin-label">Decision note</dt>
                <dd>{appeal.decisionNote || '—'}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
