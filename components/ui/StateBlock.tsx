import Link from 'next/link';
import { useTranslations } from 'next-intl';

export function EmptyState({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  const t = useTranslations('states');
  return (
    <div className="px-6 py-14 text-center">
      <p className="admin-kicker">{t('emptyKicker')}</p>
      <h2 className="mt-2 text-xl font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{body}</p>
    </div>
  );
}

export function SectionError({
  message,
  retryHref,
}: {
  message: string;
  retryHref?: string;
}) {
  const t = useTranslations('states');
  return (
    <div role="alert" className="px-6 py-10 text-center">
      <p className="admin-kicker text-danger">{t('sectionUnavailable')}</p>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-ink/75">{message}</p>
      {retryHref ? (
        <Link href={retryHref} className="admin-link mt-3 inline-block text-sm">
          {t('tryAgain')}
        </Link>
      ) : null}
    </div>
  );
}

export function ErrorState({
  message,
  retryHref,
}: {
  message: string;
  retryHref?: string;
}) {
  const t = useTranslations('states');
  return (
    <div role="alert" className="admin-card border-danger/25 bg-danger-soft/50 px-6 py-8">
      <p className="admin-kicker text-danger">{t('requestFailed')}</p>
      <h2 className="mt-2 text-xl font-semibold text-ink">{t('apiNoAnswer')}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/75">{message}</p>
      {retryHref ? (
        <Link href={retryHref} className="admin-link mt-4 inline-block text-sm">
          {t('tryAgain')}
        </Link>
      ) : null}
    </div>
  );
}
