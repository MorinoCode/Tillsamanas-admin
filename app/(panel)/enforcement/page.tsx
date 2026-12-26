import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requireModerator } from '@/lib/server-auth';
import { EnforcementConsole } from '@/components/enforcement/EnforcementConsole';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  return { title: t('enforcement') };
}

export default async function EnforcementPage() {
  await requireModerator();
  const t = await getTranslations('enforcement');

  return (
    <div>
      <p className="admin-kicker">{t('kicker')}</p>
      <h1 className="admin-heading mt-1">{t('title')}</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{t('intro')}</p>
      <p className="mt-2 max-w-3xl text-xs leading-5 text-muted">{t('note')}</p>

      <div className="mt-7">
        <EnforcementConsole />
      </div>
    </div>
  );
}
