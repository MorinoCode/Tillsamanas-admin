import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

export default async function PanelNotFound() {
  const t = await getTranslations('notFound');
  return (
    <div className="admin-card p-8">
      <p className="admin-kicker">{t('kicker')}</p>
      <h1 className="mt-2 text-2xl font-semibold">{t('title')}</h1>
      <p className="mt-2 max-w-lg text-sm leading-6 text-muted">{t('body')}</p>
      <Link href="/overview" className="admin-btn-primary mt-5">
        {t('back')}
      </Link>
    </div>
  );
}
