'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { adminClientRequest } from '@/lib/client-api';
import { SecureActionButton } from '@/components/actions/SecureActionButton';
import { MemberSearch } from './MemberSearch';
import type { MemberSummary } from '@/lib/types';

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
type ContentType = 'EVENT' | 'MESSAGE';

function cleanId(value: string): string {
  return value.trim();
}

export function EnforcementConsole() {
  const t = useTranslations('enforcementConsole');
  const tCommon = useTranslations('common');
  const tContentTypes = useTranslations('contentTypes');
  const [memberId, setMemberId] = useState('');
  const [selectedMember, setSelectedMember] = useState<MemberSummary | null>(null);
  const [days, setDays] = useState(7);
  const [memberReason, setMemberReason] = useState('');
  const [contentType, setContentType] = useState<ContentType>('EVENT');
  const [contentId, setContentId] = useState('');
  const [contentReason, setContentReason] = useState('');
  const [notice, setNotice] = useState('');

  const member = cleanId(memberId);
  const content = cleanId(contentId);
  const memberValid = ID_PATTERN.test(member);
  const contentValid = ID_PATTERN.test(content);
  const daysValid = Number.isInteger(days) && days >= 1 && days <= 3650;
  const memberReasonValid = memberReason.trim().length >= 3 && memberReason.trim().length <= 500;
  const contentReasonValid = contentReason.trim().length <= 500;
  const contentWord = contentType === 'EVENT' ? tContentTypes('event') : tContentTypes('message');
  const contentPath = contentType === 'EVENT' ? 'events' : 'messages';

  return (
    <div className="space-y-5">
      <p role="status" aria-live="polite" className="min-h-5 text-sm font-semibold text-brand">
        {notice}
      </p>

      <section className="admin-card p-5" aria-labelledby="member-actions-heading">
        <p className="admin-kicker">{t('membersKicker')}</p>
        <h2 id="member-actions-heading" className="mt-1 text-lg font-semibold">
          {t('suspensionTitle')}
        </h2>
        <p className="mt-1 max-w-2xl text-xs leading-5 text-muted">{t('suspensionBody')}</p>

        <MemberSearch
          onSelect={(member) => {
            setMemberId(member.id);
            setSelectedMember(member);
            setNotice(t('selected', { name: member.name || member.email || member.id }));
          }}
        />

        {selectedMember ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-brand/20 bg-brand-soft/50 p-3 text-xs">
            <span className="font-semibold text-ink">
              {selectedMember.name || selectedMember.email || selectedMember.id}
            </span>
            {selectedMember.name ? (
              <span className="text-muted">{selectedMember.email || tCommon('noEmail')}</span>
            ) : null}
            <span className="break-all font-mono text-[11px] text-muted">{selectedMember.id}</span>
          </div>
        ) : null}

        <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
          <div>
            <label htmlFor="member-id" className="admin-label">
              {t('memberId')}
            </label>
            <input
              id="member-id"
              dir="ltr"
              className="admin-input font-mono text-sm"
              value={memberId}
              onChange={(event) => {
                setMemberId(event.target.value);
                if (selectedMember && event.target.value.trim() !== selectedMember.id) {
                  setSelectedMember(null);
                }
              }}
              autoComplete="off"
              spellCheck={false}
              maxLength={128}
              aria-describedby="member-id-hint"
              placeholder={t('memberIdPlaceholder')}
            />
            <p id="member-id-hint" className="mt-1 text-[11px] leading-5 text-muted">
              {t('memberIdHint')}
            </p>
          </div>
          <div>
            <label htmlFor="suspension-days" className="admin-label">
              {t('suspensionDays')}
            </label>
            <input
              id="suspension-days"
              type="number"
              min={1}
              max={3650}
              className="admin-input"
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
            />
            {!daysValid ? (
              <p className="mt-1 text-[11px] text-danger">{t('daysInvalid')}</p>
            ) : null}
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="member-reason" className="admin-label">
              {t('reason')}
            </label>
            <input
              id="member-reason"
              className="admin-input"
              value={memberReason}
              onChange={(event) => setMemberReason(event.target.value)}
              maxLength={500}
              placeholder={t('reasonPlaceholder')}
            />
            {!memberReasonValid && memberReason.length > 0 ? (
              <p className="mt-1 text-[11px] text-danger">{t('reasonInvalid')}</p>
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <SecureActionButton
            label={t('suspend')}
            pendingLabel={t('suspending')}
            confirmTitle={t('suspendTitle')}
            confirmBody={t('suspendBody', { id: member, days })}
            variant="danger"
            disabled={!memberValid || !daysValid || !memberReasonValid}
            action={() =>
              adminClientRequest(`users/${member}/suspend`, {
                method: 'POST',
                body: { days, reason: memberReason.trim() },
              })
            }
            onSuccess={() => setNotice(t('suspendedNotice'))}
          />
          <SecureActionButton
            label={t('unsuspend')}
            pendingLabel={t('unsuspending')}
            confirmTitle={t('unsuspendTitle')}
            confirmBody={t('unsuspendBody', { id: member })}
            disabled={!memberValid}
            action={() => adminClientRequest(`users/${member}/unsuspend`, { method: 'POST', body: {} })}
            onSuccess={() => setNotice(t('unsuspendedNotice'))}
          />
        </div>
      </section>

      <section className="admin-card p-5" aria-labelledby="content-actions-heading">
        <p className="admin-kicker">{t('contentKicker')}</p>
        <h2 id="content-actions-heading" className="mt-1 text-lg font-semibold">
          {t('contentTitle')}
        </h2>
        <p className="mt-1 max-w-2xl text-xs leading-5 text-muted">{t('contentBody')}</p>

        <div className="mt-4 grid gap-4 lg:grid-cols-[0.6fr_1.1fr_1.3fr]">
          <div>
            <label htmlFor="content-type" className="admin-label">
              {t('contentType')}
            </label>
            <select
              id="content-type"
              className="admin-input"
              value={contentType}
              onChange={(event) => {
                setContentType(event.target.value as ContentType);
                setContentId('');
                setNotice('');
              }}
            >
              <option value="EVENT">{tContentTypes('eventOption')}</option>
              <option value="MESSAGE">{tContentTypes('messageOption')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="content-id" className="admin-label">
              {contentType === 'EVENT' ? t('contentIdEvent') : t('contentIdMessage')}
            </label>
            <input
              id="content-id"
              dir="ltr"
              className="admin-input font-mono text-sm"
              value={contentId}
              onChange={(event) => setContentId(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              maxLength={128}
              placeholder={t('contentIdPlaceholder')}
            />
          </div>
          <div>
            <label htmlFor="content-reason" className="admin-label">
              {t('contentReason')} <span className="normal-case tracking-normal">{tCommon('optional')}</span>
            </label>
            <input
              id="content-reason"
              className="admin-input"
              value={contentReason}
              onChange={(event) => setContentReason(event.target.value)}
              maxLength={500}
              placeholder={t('contentReasonPlaceholder')}
            />
            {!contentReasonValid ? (
              <p className="mt-1 text-[11px] text-danger">{t('contentReasonInvalid')}</p>
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <SecureActionButton
            label={t('hide', { type: contentWord })}
            pendingLabel={t('hiding')}
            confirmTitle={t('hideTitle', { type: contentWord })}
            confirmBody={t('hideBody', { type: contentWord, id: content })}
            variant="danger"
            disabled={!contentValid || !contentReasonValid}
            action={() =>
              adminClientRequest(`${contentPath}/${content}/hide`, {
                method: 'POST',
                body: { reason: contentReason.trim() || undefined },
              })
            }
            onSuccess={() => setNotice(contentType === 'EVENT' ? t('eventHidden') : t('messageHidden'))}
          />
          <SecureActionButton
            label={t('restore', { type: contentWord })}
            pendingLabel={t('restoring')}
            confirmTitle={t('restoreTitle', { type: contentWord })}
            confirmBody={t('restoreBody', { type: contentWord, id: content })}
            disabled={!contentValid}
            action={() => adminClientRequest(`${contentPath}/${content}/restore`, { method: 'POST', body: {} })}
            onSuccess={() => setNotice(contentType === 'EVENT' ? t('eventVisible') : t('messageVisible'))}
          />
        </div>
      </section>

      <p className="text-xs leading-5 text-muted">{t('footnote')}</p>
    </div>
  );
}
