import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { errorMessage } from '@/lib/client-api';
import { requireModerator } from '@/lib/server-auth';
import type { HomeMember } from '@/lib/types';
import { ErrorState } from '@/components/ui/StateBlock';
import { HomeMembersManager } from '@/components/home-members/HomeMembersManager';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  return { title: t('homeMembers') };
}

export default async function HomeMembersPage() {
  const { session } = await requireModerator();
  const t = await getTranslations('homeMembers');
  const tErrors = await getTranslations('errors');

  let members: HomeMember[];
  try {
    const result = await backendRequest('/home-members', { token: session.token });
    members = Array.isArray(result.data) ? (result.data as HomeMember[]) : [];
  } catch (error) {
    return (
      <ErrorState
        message={error instanceof AdminApiError ? errorMessage(error, tErrors) : t('loadFailed')}
        retryHref="/home-members"
      />
    );
  }

  return (
    <div>
      <p className="admin-kicker">{t('kicker')}</p>
      <h1 className="admin-heading mt-1">{t('title')}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{t('intro')}</p>
      <HomeMembersManager members={members} />
    </div>
  );
}
