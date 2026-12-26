'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Check, Eye, X } from '@/components/icons';
import { adminClientRequest } from '@/lib/client-api';
import type { Report } from '@/lib/types';
import { SecureActionButton } from '@/components/actions/SecureActionButton';

export function ReportActions({ report }: { report: Report }) {
  const router = useRouter();
  const t = useTranslations('reportActions');
  const tCommon = useTranslations('common');
  const tContentTypes = useTranslations('contentTypes');
  const [note, setNote] = useState('');
  const [hideTarget, setHideTarget] = useState(false);
  const [suspend, setSuspend] = useState(report.targetType === 'PROFILE');
  const [suspendDays, setSuspendDays] = useState(7);
  const [suspendReason, setSuspendReason] = useState('');
  const [dismissNote, setDismissNote] = useState('');

  const afterDecision = () => router.push('/reports');
  const contentTypeLabel =
    report.targetType === 'MESSAGE' ? tContentTypes('message') : tContentTypes('event');

  return (
    <div className="space-y-6">
      {!report.readAt ? (
        <div className="rounded-lg border border-saffron/25 bg-saffron-soft/40 p-4">
          <p className="text-sm font-semibold text-[#7c3a06]">{t('unreadTitle')}</p>
          <p className="mt-1 text-xs leading-5 text-[#7c3a06]/80">{t('unreadBody')}</p>
          <div className="mt-3">
            <SecureActionButton
              label={t('markRead')}
              pendingLabel={t('marking')}
              secure={false}
              variant="primary"
              action={() => adminClientRequest(`reports/${report.id}/read`, { method: 'POST', body: {} })}
              onSuccess={() => router.refresh()}
            />
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Check className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">{t('resolveTitle')}</h2>
              <p className="mt-1 text-xs leading-5 text-muted">{t('resolveBody')}</p>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="resolution-note" className="admin-label">
                {t('resolutionNote')} <span className="normal-case tracking-normal">{tCommon('optional')}</span>
              </label>
              <textarea
                id="resolution-note"
                className="admin-input min-h-24 resize-y"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={2000}
                placeholder={t('notePlaceholder')}
              />
            </div>

            {report.targetType !== 'PROFILE' ? (
              <label className="flex min-h-11 items-center gap-3 rounded-lg border border-line bg-paper/60 px-3 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#0f766e]"
                  checked={hideTarget}
                  onChange={(event) => setHideTarget(event.target.checked)}
                />
                {t('hideTarget', { type: contentTypeLabel })}
              </label>
            ) : null}

            {report.targetType === 'PROFILE' || report.targetUserId ? (
              <div className="rounded-lg border border-line bg-paper/60 p-3">
                {report.targetType !== 'PROFILE' ? (
                  <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#0f766e]"
                      checked={suspend}
                      onChange={(event) => setSuspend(event.target.checked)}
                    />
                    {t('suspendTarget')}
                  </label>
                ) : (
                  <p className="text-sm font-semibold">{t('profileSuspends')}</p>
                )}
                {suspend ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-[7rem_1fr]">
                    <div>
                      <label htmlFor="suspend-days" className="admin-label">
                        {t('days')}
                      </label>
                      <input
                        id="suspend-days"
                        type="number"
                        min={1}
                        max={3650}
                        className="admin-input"
                        value={suspendDays}
                        onChange={(event) => setSuspendDays(Number(event.target.value))}
                      />
                    </div>
                    <div>
                      <label htmlFor="suspend-reason" className="admin-label">
                        {t('suspendReason')}
                      </label>
                      <input
                        id="suspend-reason"
                        className="admin-input"
                        value={suspendReason}
                        onChange={(event) => setSuspendReason(event.target.value)}
                        maxLength={500}
                        placeholder={t('suspendReasonPlaceholder')}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <SecureActionButton
              label={t('resolve')}
              pendingLabel={t('resolving')}
              confirmTitle={t('resolveConfirmTitle')}
              confirmBody={
                <span>
                  {t('confirmOutcome')} {hideTarget ? `${t('confirmHide')} ` : ''}
                  {report.targetType === 'PROFILE' || suspend
                    ? t('confirmSuspend', { days: suspendDays })
                    : t('confirmNoSuspend')}
                </span>
              }
              variant="primary"
              disabled={
                (report.targetType === 'PROFILE' || suspend) &&
                (!Number.isInteger(suspendDays) || suspendDays < 1 || suspendDays > 3650)
              }
              action={() =>
                adminClientRequest(`reports/${report.id}/resolve`, {
                  method: 'POST',
                  body: {
                    note: note.trim() || undefined,
                    hideTarget,
                    ...(report.targetType === 'PROFILE' || suspend
                      ? {
                          suspensionDays: suspendDays,
                          suspensionReason: suspendReason.trim() || note.trim() || undefined,
                          ...(report.targetType !== 'PROFILE' && report.targetUserId
                            ? { suspendUserId: report.targetUserId }
                            : {}),
                        }
                      : {}),
                  },
                })
              }
              onSuccess={afterDecision}
            />
          </div>
        </section>

        <section className="rounded-xl border border-line bg-surface p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-raised text-muted">
              <X className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">{t('dismissTitle')}</h2>
              <p className="mt-1 text-xs leading-5 text-muted">{t('dismissBody')}</p>
            </div>
          </div>
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="dismiss-note" className="admin-label">
                {t('dismissNote')} <span className="normal-case tracking-normal">{tCommon('optional')}</span>
              </label>
              <textarea
                id="dismiss-note"
                className="admin-input min-h-24 resize-y"
                value={dismissNote}
                onChange={(event) => setDismissNote(event.target.value)}
                maxLength={2000}
                placeholder={t('dismissPlaceholder')}
              />
            </div>
            <SecureActionButton
              label={t('dismiss')}
              pendingLabel={t('dismissing')}
              confirmTitle={t('dismissConfirmTitle')}
              confirmBody={t('dismissConfirmBody')}
              action={() =>
                adminClientRequest(`reports/${report.id}/dismiss`, {
                  method: 'POST',
                  body: { note: dismissNote.trim() || undefined },
                })
              }
              onSuccess={afterDecision}
            />
          </div>
        </section>
      </div>

      <div className="rounded-lg border border-line bg-paper/60 p-4">
        <p className="flex items-center gap-2 text-xs font-semibold text-muted">
          <Eye className="h-4 w-4" aria-hidden="true" />
          {t('evidenceNote')}
        </p>
      </div>
    </div>
  );
}
