'use client';

import { useTranslations } from 'next-intl';
import { adminClientRequest } from '@/lib/client-api';
import { SecureActionButton } from '@/components/actions/SecureActionButton';

export function HostReviewActions({ reviewId }: { reviewId: string }) {
  const t = useTranslations('hostReviewActions');
  return (
    <div className="flex flex-wrap gap-2">
      <SecureActionButton
        label={t('approve')}
        pendingLabel={t('approving')}
        confirmTitle={t('approveTitle')}
        confirmBody={t('approveBody')}
        variant="primary"
        action={() => adminClientRequest(`host-reviews/${reviewId}/approve`, { method: 'POST', body: {} })}
      />
      <SecureActionButton
        label={t('reject')}
        pendingLabel={t('rejecting')}
        confirmTitle={t('rejectTitle')}
        confirmBody={t('rejectBody')}
        variant="danger"
        action={() => adminClientRequest(`host-reviews/${reviewId}/reject`, { method: 'POST', body: {} })}
      />
    </div>
  );
}
