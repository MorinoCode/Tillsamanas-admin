import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { formatDate, personName, shortId } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { Report } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/ui/StateBlock';
import { EvidenceViewer } from '@/components/reports/EvidenceViewer';
import { ReportActions } from '@/components/reports/ReportActions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Report detail' };

export default async function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { session } = await requireModerator();
  const { id } = await params;
  let report: Report;
  try {
    const result = await backendRequest(`/reports/${id}`, { token: session.token });
    report = result.data as Report;
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    return (
      <ErrorState
        message={error instanceof AdminApiError ? error.message : 'The report could not be loaded.'}
        retryHref={`/reports/${id}`}
      />
    );
  }

  return (
    <div>
      <Link href="/reports" className="admin-link inline-flex items-center gap-1 text-xs">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to reports
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="admin-kicker">Report · {shortId(report.id)}</p>
          <h1 className="admin-heading mt-1">{report.reason}</h1>
          <p className="mt-2 text-sm text-muted">Opened {formatDate(report.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={report.status}>{report.status}</Badge>
          {!report.readAt ? <Badge tone="UNREAD">Unread</Badge> : <Badge>Read</Badge>}
        </div>
      </div>

      <div className="mt-7 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <section className="admin-card p-5">
            <p className="admin-kicker">What was reported</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink/85">
              {report.details || 'The reporter gave no extra details.'}
            </p>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="admin-label">Reporter</dt>
                <dd className="text-sm">{personName(report.reporter)}</dd>
                <dd className="break-all text-xs text-muted">{report.reporter.email}</dd>
              </div>
              <div>
                <dt className="admin-label">Target</dt>
                <dd className="text-sm">
                  {report.targetType} · <span className="font-mono text-xs">{shortId(report.targetId)}</span>
                </dd>
                {report.targetUser ? (
                  <dd className="break-all text-xs text-muted">
                    {personName(report.targetUser)} · {report.targetUser.email}
                  </dd>
                ) : null}
              </div>
            </dl>
          </section>

          <section className="admin-card p-5">
            <p className="admin-kicker">Evidence</p>
            <h2 className="mt-1 text-lg font-semibold">Original snapshot</h2>
            <div className="mt-4">
              <EvidenceViewer reportId={report.id} />
            </div>
          </section>

          {report.status === 'PENDING' ? (
            <ReportActions report={report} />
          ) : (
            <section className="admin-card p-5">
              <p className="admin-kicker">Closed</p>
              <h2 className="mt-1 text-lg font-semibold">This report is {report.status.toLowerCase()}.</h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="admin-label">Resolved at</dt>
                  <dd className="text-sm">{formatDate(report.resolvedAt)}</dd>
                </div>
                <div>
                  <dt className="admin-label">Resolved by</dt>
                  <dd className="break-all font-mono text-xs">{report.resolvedBy || '—'}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="admin-label">Resolution note</dt>
                  <dd className="whitespace-pre-wrap text-sm">{report.resolutionNote || '—'}</dd>
                </div>
              </dl>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <section className="admin-card p-5">
            <p className="admin-kicker">Timeline</p>
            <dl className="mt-3 space-y-4 text-sm">
              <div>
                <dt className="admin-label">Created</dt>
                <dd>{formatDate(report.createdAt)}</dd>
              </div>
              <div>
                <dt className="admin-label">Read</dt>
                <dd>{formatDate(report.readAt)}</dd>
              </div>
              <div>
                <dt className="admin-label">Resolved</dt>
                <dd>{formatDate(report.resolvedAt)}</dd>
              </div>
            </dl>
          </section>
          <section className="admin-card p-5">
            <p className="admin-kicker">Private identifiers</p>
            <dl className="mt-3 space-y-3 text-xs">
              <div>
                <dt className="admin-label">Report</dt>
                <dd className="break-all font-mono">{report.id}</dd>
              </div>
              <div>
                <dt className="admin-label">Target</dt>
                <dd className="break-all font-mono">{report.targetId}</dd>
              </div>
              {report.targetUserId ? (
                <div>
                  <dt className="admin-label">Member</dt>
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
