import { AdminApiError, backendRequest } from '@/lib/backend';
import { formatDate, shortId } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { SessionRow } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState } from '@/components/ui/StateBlock';
import {
  RevokeOtherSessionsButton,
  RevokeSessionButton,
} from '@/components/sessions/SessionActions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sessions' };

export default async function SessionsPage() {
  const { session } = await requireModerator();
  let rows: SessionRow[];
  try {
    const result = await backendRequest('/auth/sessions', { token: session.token });
    rows = Array.isArray(result.data) ? (result.data as SessionRow[]) : [];
  } catch (error) {
    return (
      <ErrorState
        message={error instanceof AdminApiError ? error.message : 'The session list could not be loaded.'}
        retryHref="/sessions"
      />
    );
  }

  const now = Date.now();
  const isExpired = (row: SessionRow) =>
    !row.current &&
    !row.revokedAt &&
    (new Date(row.idleExpiresAt).getTime() <= now || new Date(row.absoluteExpiresAt).getTime() <= now);
  const activeOthers = rows.filter((row) => !row.current && !row.revokedAt && !isExpired(row)).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="admin-kicker">Account security</p>
          <h1 className="admin-heading mt-1">Sessions</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Every browser that holds a moderator session for this account. Revocation takes effect on the next request.
          </p>
        </div>
        <RevokeOtherSessionsButton count={activeOthers} />
      </div>

      <section className="admin-card mt-6 overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState title="No sessions" body="A session appears after a successful password and authenticator sign-in." />
        ) : (
          <div className="admin-scroll relative overflow-x-auto">
            <table className="admin-table min-w-[58rem]">
              <caption className="sr-only">Moderator sessions for the signed-in account</caption>
              <thead>
                <tr>
                  <th scope="col">Started</th>
                  <th scope="col">Client</th>
                  <th scope="col">Last seen</th>
                  <th scope="col">Expires</th>
                  <th scope="col">State</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap text-xs">{formatDate(row.createdAt)}</td>
                    <td className="max-w-[20rem]">
                      <span className="block font-mono text-[11px] text-muted">{row.ip || 'Unknown IP'}</span>
                      <span className="mt-1 block truncate text-xs" title={row.userAgent || undefined}>
                        {row.userAgent || 'Unknown client'}
                      </span>
                      <span className="mt-1 block font-mono text-[10px] text-muted">{shortId(row.id)}</span>
                    </td>
                    <td className="whitespace-nowrap text-xs">{formatDate(row.lastSeenAt)}</td>
                    <td className="whitespace-nowrap text-xs">
                      <span className="block">Idle: {formatDate(row.idleExpiresAt)}</span>
                      <span className="block text-muted">Max: {formatDate(row.absoluteExpiresAt)}</span>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {row.current ? <Badge tone="APPROVED">This browser</Badge> : null}
                        {row.revokedAt ? (
                          <Badge tone="REJECTED">Revoked</Badge>
                        ) : isExpired(row) ? (
                          <Badge tone="REJECTED">Expired</Badge>
                        ) : (
                          <Badge tone="PENDING">Active</Badge>
                        )}
                      </div>
                    </td>
                    <td>
                      {!row.current && !row.revokedAt && !isExpired(row) ? (
                        <RevokeSessionButton sessionId={row.id} />
                      ) : null}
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
