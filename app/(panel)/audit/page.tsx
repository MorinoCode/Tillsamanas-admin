import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { errorMessage } from '@/lib/client-api';
import { formatDate, shortId } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { AuthEvent, ModerationAction } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState, SectionError } from '@/components/ui/StateBlock';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  return { title: t('audit') };
}

function Metadata({ value, label }: { value: unknown; label: string }) {
  if (value === null || value === undefined) return <span className="text-muted">—</span>;
  return (
    <details>
      <summary className="cursor-pointer text-xs font-semibold text-brand">{label}</summary>
      <pre className="admin-scroll mt-2 max-h-40 max-w-sm overflow-auto rounded bg-ink p-2 text-[10px] leading-5 text-paper/80">
        {JSON.stringify(value, null, 2)}
      </pre>
    </details>
  );
}

export default async function AuditPage() {
  const { session } = await requireModerator();
  const t = await getTranslations('audit');
  const tErrors = await getTranslations('errors');
  const tCommon = await getTranslations('common');
  const tTargets = await getTranslations('targetTypes');
  const tReasons = await getTranslations('reasons');
  const tAuditActions = await getTranslations('auditActions');
  const tAuthEvents = await getTranslations('authEvents');
  const locale = await getLocale();

  const targetLabels: Record<string, string> = {
    PROFILE: tTargets('PROFILE'),
    EVENT: tTargets('EVENT'),
    MESSAGE: tTargets('MESSAGE'),
    USER: tTargets('USER'),
    REPORT: tTargets('REPORT'),
    HOST_REVIEW: tTargets('HOST_REVIEW'),
    APPEAL: tTargets('APPEAL'),
    HOME_CARD: tTargets('HOME_CARD'),
    HOME_MEMBER: tTargets('HOME_MEMBER'),
  };
  const reasonLabels: Record<string, string> = {
    HARASSMENT: tReasons('HARASSMENT'),
    SPAM: tReasons('SPAM'),
    FAKE_PROFILE: tReasons('FAKE_PROFILE'),
    INAPPROPRIATE_CONTENT: tReasons('INAPPROPRIATE_CONTENT'),
    SAFETY_RISK: tReasons('SAFETY_RISK'),
    OTHER: tReasons('OTHER'),
  };
  const actionLabels: Record<string, string> = {
    USER_SUSPENDED: tAuditActions('USER_SUSPENDED'),
    USER_UNSUSPENDED: tAuditActions('USER_UNSUSPENDED'),
    EVENT_HIDDEN: tAuditActions('EVENT_HIDDEN'),
    EVENT_RESTORED: tAuditActions('EVENT_RESTORED'),
    MESSAGE_HIDDEN: tAuditActions('MESSAGE_HIDDEN'),
    MESSAGE_RESTORED: tAuditActions('MESSAGE_RESTORED'),
    REPORT_READ: tAuditActions('REPORT_READ'),
    REPORT_RESOLVED: tAuditActions('REPORT_RESOLVED'),
    REPORT_DISMISSED: tAuditActions('REPORT_DISMISSED'),
    EVIDENCE_VIEWED: tAuditActions('EVIDENCE_VIEWED'),
    HOST_REVIEW_APPROVED: tAuditActions('HOST_REVIEW_APPROVED'),
    HOST_REVIEW_REJECTED: tAuditActions('HOST_REVIEW_REJECTED'),
    APPEAL_ACCEPTED: tAuditActions('APPEAL_ACCEPTED'),
    APPEAL_REJECTED: tAuditActions('APPEAL_REJECTED'),
    HOME_CARD_CREATED: tAuditActions('HOME_CARD_CREATED'),
    HOME_CARD_UPDATED: tAuditActions('HOME_CARD_UPDATED'),
    HOME_CARD_DELETED: tAuditActions('HOME_CARD_DELETED'),
    HOME_MEMBER_CREATED: tAuditActions('HOME_MEMBER_CREATED'),
    HOME_MEMBER_UPDATED: tAuditActions('HOME_MEMBER_UPDATED'),
    HOME_MEMBER_DELETED: tAuditActions('HOME_MEMBER_DELETED'),
  };
  const eventLabels: Record<string, string> = {
    LOGIN_SUCCEEDED: tAuthEvents('LOGIN_SUCCEEDED'),
    LOGIN_FAILED: tAuthEvents('LOGIN_FAILED'),
    MFA_SUCCEEDED: tAuthEvents('MFA_SUCCEEDED'),
    MFA_FAILED: tAuthEvents('MFA_FAILED'),
    NEW_IP: tAuthEvents('NEW_IP'),
    REAUTH_SUCCEEDED: tAuthEvents('REAUTH_SUCCEEDED'),
    REAUTH_FAILED: tAuthEvents('REAUTH_FAILED'),
    RECOVERY_CODE_USED: tAuthEvents('RECOVERY_CODE_USED'),
    SESSION_REVOKED: tAuthEvents('SESSION_REVOKED'),
    SESSIONS_REVOKED: tAuthEvents('SESSIONS_REVOKED'),
    LOGOUT: tAuthEvents('LOGOUT'),
    MFA_CHALLENGE_ISSUED: tAuthEvents('MFA_CHALLENGE_ISSUED'),
    MFA_CHALLENGE_INVALID: tAuthEvents('MFA_CHALLENGE_INVALID'),
    MFA_ENROLLMENT_REQUIRED: tAuthEvents('MFA_ENROLLMENT_REQUIRED'),
    MFA_ENABLED: tAuthEvents('MFA_ENABLED'),
    MFA_DISABLED: tAuthEvents('MFA_DISABLED'),
  };
  const describeError = (reason: unknown, fallback: string) =>
    reason instanceof AdminApiError ? errorMessage(reason, tErrors) : fallback;

  const [actionsResult, eventsResult] = await Promise.allSettled([
    backendRequest('/actions', { token: session.token }),
    backendRequest('/auth-events?limit=100', { token: session.token }),
  ]);

  if (actionsResult.status === 'rejected' && eventsResult.status === 'rejected') {
    return (
      <ErrorState
        message={describeError(actionsResult.reason, t('loadFailed'))}
        retryHref="/audit"
      />
    );
  }

  const actionsError =
    actionsResult.status === 'rejected'
      ? describeError(actionsResult.reason, t('actionsLoadFailed'))
      : '';
  const eventsError =
    eventsResult.status === 'rejected'
      ? describeError(eventsResult.reason, t('eventsLoadFailed'))
      : '';
  const actions = actionsResult.status === 'fulfilled' && Array.isArray(actionsResult.value.data)
    ? (actionsResult.value.data as ModerationAction[])
    : [];
  const events = eventsResult.status === 'fulfilled' && Array.isArray(eventsResult.value.data)
    ? (eventsResult.value.data as AuthEvent[])
    : [];

  return (
    <div>
      <p className="admin-kicker">{t('kicker')}</p>
      <h1 className="admin-heading mt-1">{t('title')}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{t('intro')}</p>

      <section className="admin-card mt-6 overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">{t('actionsTitle')}</h2>
          <p className="text-xs text-muted">{t('actionsSubtitle')}</p>
        </div>
        {actionsError ? (
          <SectionError message={actionsError} retryHref="/audit" />
        ) : actions.length === 0 ? (
          <EmptyState title={t('actionsEmptyTitle')} body={t('actionsEmptyBody')} />
        ) : (
          <div className="admin-scroll relative overflow-x-auto">
            <table className="admin-table min-w-[56rem]">
              <caption className="sr-only">{t('actionsCaption')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('colWhen')}</th>
                  <th scope="col">{t('colModerator')}</th>
                  <th scope="col">{t('colAction')}</th>
                  <th scope="col">{t('colTarget')}</th>
                  <th scope="col">{t('colReason')}</th>
                  <th scope="col">{t('colData')}</th>
                </tr>
              </thead>
              <tbody>
                {actions.map((action) => (
                  <tr key={action.id}>
                    <td className="whitespace-nowrap text-xs">{formatDate(action.createdAt, locale)}</td>
                    <td>
                      <span className="block text-xs font-semibold">{action.moderator.name}</span>
                      <span className="block text-[10px] text-muted">{action.moderator.email}</span>
                    </td>
                    <td>
                      <Badge>{actionLabels[action.action] ?? action.action}</Badge>
                    </td>
                    <td className="text-xs">
                      <span className="block">{targetLabels[action.targetType] ?? action.targetType}</span>
                      <span className="font-mono text-[10px] text-muted">{shortId(action.targetId)}</span>
                    </td>
                    <td className="max-w-[16rem] text-xs">
                      {action.reason ? (reasonLabels[action.reason] ?? action.reason) : '—'}
                    </td>
                    <td><Metadata value={action.metadata} label={t('metadata')} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-card mt-5 overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">{t('eventsTitle')}</h2>
          <p className="text-xs text-muted">{t('eventsSubtitle')}</p>
        </div>
        {eventsError ? (
          <SectionError message={eventsError} retryHref="/audit" />
        ) : events.length === 0 ? (
          <EmptyState title={t('eventsEmptyTitle')} body={t('eventsEmptyBody')} />
        ) : (
          <div className="admin-scroll relative overflow-x-auto">
            <table className="admin-table min-w-[56rem]">
              <caption className="sr-only">{t('eventsCaption')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('colWhen')}</th>
                  <th scope="col">{t('colEmail')}</th>
                  <th scope="col">{t('colEvent')}</th>
                  <th scope="col">{t('colNetwork')}</th>
                  <th scope="col">{t('colReason')}</th>
                  <th scope="col">{t('colData')}</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td className="whitespace-nowrap text-xs">{formatDate(event.createdAt, locale)}</td>
                    <td className="break-all text-xs">{event.email}</td>
                    <td>
                      <Badge tone={event.event.includes('FAILED') ? 'REJECTED' : 'APPROVED'}>
                        {eventLabels[event.event] ?? event.event}
                      </Badge>
                    </td>
                    <td className="text-xs">
                      <span className="block font-mono">{event.ip || '—'}</span>
                      <span className="block max-w-[16rem] truncate text-[10px] text-muted" title={event.userAgent || undefined}>
                        {event.userAgent || tCommon('unknownClient')}
                      </span>
                    </td>
                    <td className="max-w-[14rem] text-xs">
                      {event.reason ? (reasonLabels[event.reason] ?? event.reason) : '—'}
                    </td>
                    <td><Metadata value={event.metadata} label={t('metadata')} /></td>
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
