'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Check } from '@/components/icons';
import { adminClientRequest } from '@/lib/client-api';
import type { Appeal } from '@/lib/types';
import { SecureActionButton } from '@/components/actions/SecureActionButton';

export function AppealDecision({ appeal }: { appeal: Appeal }) {
  const router = useRouter();
  const t = useTranslations('appealDecision');
  const tCommon = useTranslations('common');
  const tStatuses = useTranslations('statuses');
  const [note, setNote] = useState('');

  const statusLabels: Record<string, string> = {
    PENDING: tStatuses('PENDING'),
    ACCEPTED: tStatuses('ACCEPTED'),
    REJECTED: tStatuses('REJECTED'),
  };

  if (appeal.status !== 'PENDING') {
    const statusLabel = (statusLabels[appeal.status] ?? appeal.status).toLowerCase();
    return (
      <div className="rounded-lg border border-line bg-paper/60 p-4 text-sm">
        <p className="font-semibold">{t('closedStatus', { status: statusLabel })}</p>
        <p className="mt-1 text-muted">{appeal.decisionNote || t('noNote')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="appeal-note" className="admin-label">
          {t('note')} <span className="normal-case tracking-normal">{tCommon('optional')}</span>
        </label>
        <textarea
          id="appeal-note"
          className="admin-input min-h-24 resize-y"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={2000}
          placeholder={t('notePlaceholder')}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <SecureActionButton
          label={t('accept')}
          pendingLabel={t('accepting')}
          confirmTitle={t('acceptTitle')}
          confirmBody={t('acceptBody')}
          variant="primary"
          action={() =>
            adminClientRequest(`appeals/${appeal.id}/accept`, {
              method: 'POST',
              body: { note: note.trim() || undefined },
            })
          }
          onSuccess={() => router.push('/appeals')}
        />
        <SecureActionButton
          label={t('reject')}
          pendingLabel={t('rejecting')}
          confirmTitle={t('rejectTitle')}
          confirmBody={t('rejectBody')}
          variant="danger"
          action={() =>
            adminClientRequest(`appeals/${appeal.id}/reject`, {
              method: 'POST',
              body: { note: note.trim() || undefined },
            })
          }
          onSuccess={() => router.push('/appeals')}
        />
      </div>
      <p className="flex items-start gap-2 text-xs leading-5 text-muted">
        <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        {t('staleNote')}
      </p>
    </div>
  );
}
