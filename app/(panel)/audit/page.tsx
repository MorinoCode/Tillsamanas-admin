import { AdminApiError, backendRequest } from '@/lib/backend';
import { formatDate, shortId } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { AuthEvent, ModerationAction } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState, SectionError } from '@/components/ui/StateBlock';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Audit' };

function Metadata({ value }: { value: unknown }) {
  if (value === null || value === undefined) return <span className="text-muted">—</span>;
  return (
    <details>
      <summary className="cursor-pointer text-xs font-semibold text-brand">Metadata</summary>
      <pre className="admin-scroll mt-2 max-h-40 max-w-sm overflow-auto rounded bg-ink p-2 text-[10px] leading-5 text-paper/80">
        {JSON.stringify(value, null, 2)}
      </pre>
    </details>
  );
}

export default async function AuditPage() {
  const { session } = await requireModerator();
  const [actionsResult, eventsResult] = await Promise.allSettled([
    backendRequest('/actions', { token: session.token }),
    backendRequest('/auth-events?limit=100', { token: session.token }),
  ]);

  if (actionsResult.status === 'rejected' && eventsResult.status === 'rejected') {
    return (
      <ErrorState
        message={
          actionsResult.reason instanceof AdminApiError
            ? actionsResult.reason.message
            : 'The audit trail could not be loaded.'
        }
        retryHref="/audit"
      />
    );
  }

  const actionsError =
    actionsResult.status === 'rejected'
      ? actionsResult.reason instanceof AdminApiError
        ? actionsResult.reason.message
        : 'The moderation action log could not be loaded.'
      : '';
  const eventsError =
    eventsResult.status === 'rejected'
      ? eventsResult.reason instanceof AdminApiError
        ? eventsResult.reason.message
        : 'The sign-in event log could not be loaded.'
      : '';
  const actions = actionsResult.status === 'fulfilled' && Array.isArray(actionsResult.value.data)
    ? (actionsResult.value.data as ModerationAction[])
    : [];
  const events = eventsResult.status === 'fulfilled' && Array.isArray(eventsResult.value.data)
    ? (eventsResult.value.data as AuthEvent[])
    : [];

  return (
    <div>
      <p className="admin-kicker">Accountability</p>
      <h1 className="admin-heading mt-1">Audit</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
        The latest moderation actions and moderator sign-in events. Rows are read-only and kept by the backend retention
        policy.
      </p>

      <section className="admin-card mt-6 overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">Moderation actions</h2>
          <p className="text-xs text-muted">Last 100 actions, newest first.</p>
        </div>
        {actionsError ? (
          <SectionError message={actionsError} retryHref="/audit" />
        ) : actions.length === 0 ? (
          <EmptyState title="No actions yet" body="A resolved report, suspension or host decision will appear here." />
        ) : (
          <div className="admin-scroll relative overflow-x-auto">
            <table className="admin-table min-w-[56rem]">
              <caption className="sr-only">Latest moderation actions</caption>
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Moderator</th>
                  <th scope="col">Action</th>
                  <th scope="col">Target</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Data</th>
                </tr>
              </thead>
              <tbody>
                {actions.map((action) => (
                  <tr key={action.id}>
                    <td className="whitespace-nowrap text-xs">{formatDate(action.createdAt)}</td>
                    <td>
                      <span className="block text-xs font-semibold">{action.moderator.name}</span>
                      <span className="block text-[10px] text-muted">{action.moderator.email}</span>
                    </td>
                    <td>
                      <Badge>{action.action}</Badge>
                    </td>
                    <td className="text-xs">
                      <span className="block">{action.targetType}</span>
                      <span className="font-mono text-[10px] text-muted">{shortId(action.targetId)}</span>
                    </td>
                    <td className="max-w-[16rem] text-xs">{action.reason || '—'}</td>
                    <td><Metadata value={action.metadata} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-card mt-5 overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">Sign-in events</h2>
          <p className="text-xs text-muted">Passwords and codes are never recorded here.</p>
        </div>
        {eventsError ? (
          <SectionError message={eventsError} retryHref="/audit" />
        ) : events.length === 0 ? (
          <EmptyState title="No sign-in events" body="Sign-in, MFA and session events will appear here." />
        ) : (
          <div className="admin-scroll relative overflow-x-auto">
            <table className="admin-table min-w-[56rem]">
              <caption className="sr-only">Latest moderator sign-in events</caption>
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Email</th>
                  <th scope="col">Event</th>
                  <th scope="col">Network</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Data</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td className="whitespace-nowrap text-xs">{formatDate(event.createdAt)}</td>
                    <td className="break-all text-xs">{event.email}</td>
                    <td>
                      <Badge tone={event.event.includes('FAILED') ? 'REJECTED' : 'APPROVED'}>{event.event}</Badge>
                    </td>
                    <td className="text-xs">
                      <span className="block font-mono">{event.ip || '—'}</span>
                      <span className="block max-w-[16rem] truncate text-[10px] text-muted" title={event.userAgent || undefined}>
                        {event.userAgent || 'Unknown client'}
                      </span>
                    </td>
                    <td className="max-w-[14rem] text-xs">{event.reason || '—'}</td>
                    <td><Metadata value={event.metadata} /></td>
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
