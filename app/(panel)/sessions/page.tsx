import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { errorMessage } from '@/lib/client-api';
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

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  return { title: t('sessions') };
}

export default async function SessionsPage() {
  const { session } = await requireModerator();
  const t = await getTranslations('sessions');
  const tErrors = await getTranslations('errors');
  const tCommon = await getTranslations('common');
  const locale = await getLocale();
  let rows: SessionRow[];
  try {
    const result = await backendRequest('/auth/sessions', { token: session.token });
    rows = Array.isArray(result.data) ? (result.data as SessionRow[]) : [];
  } catch (error) {
    return (
      <ErrorState
        message={error instanceof AdminApiError ? errorMessage(error, tErrors) : t('loadFailed')}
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
          <p className="admin-kicker">{t('kicker')}</p>
          <h1 className="admin-heading mt-1">{t('title')}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{t('intro')}</p>
        </div>
        <RevokeOtherSessionsButton count={activeOthers} />
      </div>

      <section className="admin-card mt-6 overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState title={t('emptyTitle')} body={t('emptyBody')} />
        ) : (
          <div className="admin-scroll relative overflow-x-auto">
            <table className="admin-table min-w-[58rem]">
              <caption className="sr-only">{t('caption')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('colStarted')}</th>
                  <th scope="col">{t('colClient')}</th>
                  <th scope="col">{t('colLastSeen')}</th>
                  <th scope="col">{t('colExpires')}</th>
                  <th scope="col">{t('colState')}</th>
                  <th scope="col">{t('colAction')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap text-xs">{formatDate(row.createdAt, locale)}</td>
                    <td className="max-w-[20rem]">
                      <span className="block font-mono text-[11px] text-muted">{row.ip || tCommon('unknownIp')}</span>
                      <span className="mt-1 block truncate text-xs" title={row.userAgent || undefined}>
                        {row.userAgent || tCommon('unknownClient')}
                      </span>
                      <span className="mt-1 block font-mono text-[10px] text-muted">{shortId(row.id)}</span>
                    </td>
                    <td className="whitespace-nowrap text-xs">{formatDate(row.lastSeenAt, locale)}</td>
                    <td className="whitespace-nowrap text-xs">
                      <span className="block">{t('idle', { date: formatDate(row.idleExpiresAt, locale) })}</span>
                      <span className="block text-muted">{t('max', { date: formatDate(row.absoluteExpiresAt, locale) })}</span>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {row.current ? <Badge tone="APPROVED">{t('thisBrowser')}</Badge> : null}
                        {row.revokedAt ? (
                          <Badge tone="REJECTED">{t('revoked')}</Badge>
                        ) : isExpired(row) ? (
                          <Badge tone="REJECTED">{t('expired')}</Badge>
                        ) : (
                          <Badge tone="PENDING">{t('active')}</Badge>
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
