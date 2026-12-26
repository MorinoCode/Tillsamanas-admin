'use client';

import { useTranslations } from 'next-intl';
import { adminClientRequest } from '@/lib/client-api';
import { SecureActionButton } from '@/components/actions/SecureActionButton';

export function RevokeOtherSessionsButton({ count }: { count: number }) {
  const t = useTranslations('sessionActions');
  return (
    <SecureActionButton
      label={t('revokeOthers')}
      pendingLabel={t('revoking')}
      confirmTitle={t('revokeOthersTitle')}
      confirmBody={t('revokeOthersBody', { count })}
      variant="danger"
      secure={false}
      disabled={count === 0}
      action={() => adminClientRequest('auth/sessions/revoke-others', { method: 'POST', body: {} })}
    />
  );
}

export function RevokeSessionButton({ sessionId }: { sessionId: string }) {
  const t = useTranslations('sessionActions');
  return (
    <SecureActionButton
      label={t('revoke')}
      pendingLabel={t('revoking')}
      confirmTitle={t('revokeTitle')}
      confirmBody={t('revokeBody')}
      variant="danger"
      secure={false}
      action={() => adminClientRequest(`auth/sessions/${sessionId}/revoke`, { method: 'POST', body: {} })}
    />
  );
}
