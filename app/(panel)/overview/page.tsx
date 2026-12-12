import Link from 'next/link';
import { AlertTriangle, ArrowUpRight, Clock3, Gavel, ShieldCheck } from 'lucide-react';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { formatDate, formatRelative } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { Stats } from '@/lib/types';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/StateBlock';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Overview' };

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
        <ArrowUpRight className="h-4 w-4 text-muted transition group-hover:text-brand" aria-hidden="true" />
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
  let stats: Stats;
  try {
    const result = await backendRequest('/stats', { token: session.token });
    stats = result.data as Stats;
  } catch (error) {
    const message =
      error instanceof AdminApiError ? error.message : 'The dashboard could not be loaded.';
    return (
      <ErrorState
        message={message}
        retryHref={error instanceof AdminApiError && error.status === 401 ? '/login?expired=1' : '/overview'}
      />
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="admin-kicker">Safety operations</p>
          <h1 className="admin-heading mt-1">The desk, at a glance</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Signed in as {session.moderator.name}. Destructive decisions need a fresh password and authenticator code.
          </p>
        </div>
        <p className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-muted">
          Times shown in Europe/Stockholm
        </p>
      </div>

      <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Pending reports" value={stats.pendingReports} detail="All open reports" href="/reports" />
        <Stat
          label="Unread"
          value={stats.unreadReports}
          detail="Nobody has opened these yet"
          href="/reports?queue=unread"
        />
        <Stat
          label="Overdue"
          value={stats.overdueReports}
          detail={`Past the ${stats.sla.firstResponseHours} h first-response target`}
          href="/reports?queue=overdue"
          tone={stats.overdueReports > 0 ? 'danger' : undefined}
        />
        <Stat
          label="Urgent"
          value={stats.urgentReports}
          detail={`Safety risk older than ${stats.sla.urgentHours} h`}
          href="/reports?queue=urgent"
          tone={stats.urgentReports > 0 ? 'danger' : undefined}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="admin-kicker">Queues</p>
              <h2 className="mt-1 text-xl font-semibold">Keep the response promise</h2>
            </div>
            <Clock3 className="h-5 w-5 text-saffron" aria-hidden="true" />
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Link href="/reports" className="flex min-h-16 items-center justify-between rounded-lg border border-line bg-paper/60 px-4 py-3 hover:border-brand/40">
              <span>
                <span className="block text-sm font-bold">Reports</span>
                <span className="block text-xs text-muted">Newest first</span>
              </span>
              <span className="text-xl font-semibold">{stats.pendingReports}</span>
            </Link>
            <Link href="/appeals" className="flex min-h-16 items-center justify-between rounded-lg border border-line bg-paper/60 px-4 py-3 hover:border-brand/40">
              <span>
                <span className="block text-sm font-bold">Member appeals</span>
                <span className="block text-xs text-muted">Pending review</span>
              </span>
              <span className="text-xl font-semibold">{stats.pendingAppeals}</span>
            </Link>
            <Link href="/host-reviews" className="flex min-h-16 items-center justify-between rounded-lg border border-line bg-paper/60 px-4 py-3 hover:border-brand/40">
              <span>
                <span className="block text-sm font-bold">Host reviews</span>
                <span className="block text-xs text-muted">Hosting requests</span>
              </span>
              <span className="text-xl font-semibold">{stats.pendingHostReviews}</span>
            </Link>
            <Link href="/audit" className="flex min-h-16 items-center justify-between rounded-lg border border-line bg-paper/60 px-4 py-3 hover:border-brand/40">
              <span>
                <span className="block text-sm font-bold">Audit trail</span>
                <span className="block text-xs text-muted">Last 100 actions</span>
              </span>
              <span className="text-xl font-semibold">→</span>
            </Link>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="admin-kicker">On-call</p>
              <h2 className="mt-1 text-xl font-semibold">Response owners</h2>
            </div>
            <ShieldCheck className="h-5 w-5 text-brand" aria-hidden="true" />
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="admin-label">Owner</dt>
              <dd>{stats.sla.owner || 'Not configured'}</dd>
            </div>
            <div>
              <dt className="admin-label">Backup</dt>
              <dd>{stats.sla.backup || 'Not configured'}</dd>
            </div>
            <div>
              <dt className="admin-label">Escalation</dt>
              <dd className="break-all">{stats.sla.escalationEmail || 'Not configured'}</dd>
            </div>
            <div>
              <dt className="admin-label">Targets</dt>
              <dd>
                {stats.sla.firstResponseHours} h first response · {stats.sla.urgentHours} h urgent
              </dd>
            </div>
          </dl>
          {stats.oldestPendingReportAt ? (
            <p className="mt-4 flex items-start gap-2 rounded-lg bg-saffron-soft/60 px-3 py-2 text-xs leading-5 text-[#7c3a06]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Oldest unread report: {formatDate(stats.oldestPendingReportAt)} ({formatRelative(stats.oldestPendingReportAt)})
            </p>
          ) : null}
        </Card>
      </div>

      <p className="mt-5 flex items-center gap-2 text-xs text-muted">
        <Gavel className="h-4 w-4" aria-hidden="true" />
        Every decision writes an audit row. Evidence views are recorded one by one.
      </p>
    </div>
  );
}
