import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowLeft } from '@/components/icons';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { errorMessage } from '@/lib/client-api';
import { formatDate, personName, shortId } from '@/lib/format';
import { requireModerator } from '@/lib/server-auth';
import type { Appeal } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/ui/StateBlock';
import { AppealDecision } from '@/components/appeals/AppealDecision';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  return { title: t('appealDetail') };
}

export default async function AppealDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { session } = await requireModerator();
  const t = await getTranslations('appealDetail');
  const tErrors = await getTranslations('errors');
  const tCommon = await getTranslations('common');
  const tStatuses = await getTranslations('statuses');
  const locale = await getLocale();

  const statusLabels: Record<string, string> = {
    PENDING: tStatuses('PENDING'),
    ACCEPTED: tStatuses('ACCEPTED'),
    REJECTED: tStatuses('REJECTED'),
  };
  const unknownMember = tCommon('unknownMember');

  const { id } = await params;
  let appeal: Appeal;
  try {
    const result = await backendRequest(`/appeals/${id}`, { token: session.token });
    appeal = result.data as Appeal;
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) notFound();
    return (
      <ErrorState
        message={error instanceof AdminApiError ? errorMessage(error, tErrors) : t('loadFailed')}
        retryHref={`/appeals/${id}`}
      />
    );
  }

  const statusLabel = statusLabels[appeal.status] ?? appeal.status;

  return (
    <div>
      <Link href="/appeals" className="admin-link inline-flex items-center gap-1 text-xs">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t('back')}
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="admin-kicker">{t('kicker', { id: shortId(appeal.id) })}</p>
          <h1 className="admin-heading mt-1">{t('title')}</h1>
        </div>
        <Badge tone={appeal.status}>{statusLabel}</Badge>
      </div>

      <div className="mt-7 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <section className="admin-card p-5">
            <p className="admin-kicker">{t('statementKicker')}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink/85">{appeal.message}</p>
          </section>

          <section className="admin-card p-5">
            <p className="admin-kicker">{t('decisionKicker')}</p>
            <h2 className="mt-1 text-lg font-semibold">{t('decisionTitle')}</h2>
            <div className="mt-4">
              <AppealDecision appeal={appeal} />
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="admin-card p-5">
            <p className="admin-kicker">{t('memberKicker')}</p>
            <p className="mt-2 font-semibold">{personName(appeal.user, unknownMember)}</p>
            <p className="break-all text-sm text-muted">{appeal.user.email}</p>
            {appeal.user.deletedAt ? <p className="mt-2 text-xs text-danger">{t('accountDeleted')}</p> : null}
          </section>
          <section className="admin-card p-5">
            <p className="admin-kicker">{t('snapshotKicker')}</p>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="admin-label">{t('reason')}</dt>
                <dd className="whitespace-pre-wrap">{appeal.suspensionReason}</dd>
              </div>
              <div>
                <dt className="admin-label">{t('ends')}</dt>
                <dd>{formatDate(appeal.suspendedUntil, locale)}</dd>
              </div>
              <div>
                <dt className="admin-label">{t('filed')}</dt>
                <dd>{formatDate(appeal.createdAt, locale)}</dd>
              </div>
              <div>
                <dt className="admin-label">{t('decided')}</dt>
                <dd>{formatDate(appeal.decidedAt, locale)}</dd>
              </div>
              <div>
                <dt className="admin-label">{t('decisionNote')}</dt>
                <dd>{appeal.decisionNote || '—'}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
