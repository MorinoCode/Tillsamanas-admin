import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { errorMessage } from '@/lib/client-api';
import { requireModerator } from '@/lib/server-auth';
import type { HomeCard } from '@/lib/types';
import { ErrorState } from '@/components/ui/StateBlock';
import { HomeCardsManager } from '@/components/home-cards/HomeCardsManager';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  return { title: t('homeCards') };
}

export default async function HomeCardsPage() {
  const { session } = await requireModerator();
  const t = await getTranslations('homeCards');
  const tErrors = await getTranslations('errors');

  let cards: HomeCard[];
  try {
    const result = await backendRequest('/home-cards', { token: session.token });
    cards = Array.isArray(result.data) ? (result.data as HomeCard[]) : [];
  } catch (error) {
    return (
      <ErrorState
        message={error instanceof AdminApiError ? errorMessage(error, tErrors) : t('loadFailed')}
        retryHref="/home-cards"
      />
    );
  }

  return (
    <div>
      <p className="admin-kicker">{t('kicker')}</p>
      <h1 className="admin-heading mt-1">{t('title')}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{t('intro')}</p>
      <HomeCardsManager cards={cards} />
    </div>
  );
}
