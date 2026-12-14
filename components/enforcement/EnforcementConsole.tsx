'use client';

import { useState } from 'react';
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
  const contentLabel = contentType === 'EVENT' ? 'event' : 'message';
  const contentPath = contentType === 'EVENT' ? 'events' : 'messages';

  return (
    <div className="space-y-5">
      <p role="status" aria-live="polite" className="min-h-5 text-sm font-semibold text-brand">
        {notice}
      </p>

      <section className="admin-card p-5" aria-labelledby="member-actions-heading">
        <p className="admin-kicker">Members</p>
        <h2 id="member-actions-heading" className="mt-1 text-lg font-semibold">
          Suspension
        </h2>
        <p className="mt-1 max-w-2xl text-xs leading-5 text-muted">
          Suspending blocks sign-in, chat, RSVP and hosting until the period ends. Unsuspending lifts it immediately.
        </p>

        <MemberSearch
          onSelect={(member) => {
            setMemberId(member.id);
            setSelectedMember(member);
            setNotice(`Selected ${member.name || member.email || member.id}. Review the member before acting.`);
          }}
        />

        {selectedMember ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-brand/20 bg-brand-soft/50 p-3 text-xs">
            <span className="font-semibold text-ink">
              {selectedMember.name || selectedMember.email || selectedMember.id}
            </span>
            {selectedMember.name ? (
              <span className="text-muted">{selectedMember.email || 'No email'}</span>
            ) : null}
            <span className="break-all font-mono text-[11px] text-muted">{selectedMember.id}</span>
          </div>
        ) : null}

        <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
          <div>
            <label htmlFor="member-id" className="admin-label">
              Member ID
            </label>
            <input
              id="member-id"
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
              placeholder="Member UUID from a report or the audit trail"
            />
            <p id="member-id-hint" className="mt-1 text-[11px] leading-5 text-muted">
              Search above, or paste an ID from a report or the audit trail. Letters, numbers, hyphen and underscore only.
            </p>
          </div>
          <div>
            <label htmlFor="suspension-days" className="admin-label">
              Suspension days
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
              <p className="mt-1 text-[11px] text-danger">Use a whole number from 1 to 3650.</p>
            ) : null}
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="member-reason" className="admin-label">
              Reason
            </label>
            <input
              id="member-reason"
              className="admin-input"
              value={memberReason}
              onChange={(event) => setMemberReason(event.target.value)}
              maxLength={500}
              placeholder="What did the member do?"
            />
            {!memberReasonValid && memberReason.length > 0 ? (
              <p className="mt-1 text-[11px] text-danger">The reason must be 3 to 500 characters.</p>
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <SecureActionButton
            label="Suspend member"
            pendingLabel="Suspending…"
            confirmTitle="Suspend this member?"
            confirmBody={`Member ${member} will be suspended for ${days} ${days === 1 ? 'day' : 'days'}. Sign-in, chat, RSVP and hosting will stop.`}
            variant="danger"
            disabled={!memberValid || !daysValid || !memberReasonValid}
            action={() =>
              adminClientRequest(`users/${member}/suspend`, {
                method: 'POST',
                body: { days, reason: memberReason.trim() },
              })
            }
            onSuccess={() => setNotice('Member suspended.')}
          />
          <SecureActionButton
            label="Unsuspend member"
            pendingLabel="Unsuspending…"
            confirmTitle="Lift this suspension?"
            confirmBody={`Member ${member} can sign in and use the community again immediately. This does not restore deleted content.`}
            disabled={!memberValid}
            action={() => adminClientRequest(`users/${member}/unsuspend`, { method: 'POST', body: {} })}
            onSuccess={() => setNotice('Member unsuspended.')}
          />
        </div>
      </section>

      <section className="admin-card p-5" aria-labelledby="content-actions-heading">
        <p className="admin-kicker">Reported content</p>
        <h2 id="content-actions-heading" className="mt-1 text-lg font-semibold">
          Hide or restore
        </h2>
        <p className="mt-1 max-w-2xl text-xs leading-5 text-muted">
          Hiding removes the event or message from member views and keeps the row for evidence. Restoring makes it
          visible again.
        </p>

        <div className="mt-4 grid gap-4 lg:grid-cols-[0.6fr_1.1fr_1.3fr]">
          <div>
            <label htmlFor="content-type" className="admin-label">
              Content type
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
              <option value="EVENT">Event</option>
              <option value="MESSAGE">Message</option>
            </select>
          </div>
          <div>
            <label htmlFor="content-id" className="admin-label">
              {contentType === 'EVENT' ? 'Event ID' : 'Message ID'}
            </label>
            <input
              id="content-id"
              className="admin-input font-mono text-sm"
              value={contentId}
              onChange={(event) => setContentId(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              maxLength={128}
              placeholder="UUID from a report"
            />
          </div>
          <div>
            <label htmlFor="content-reason" className="admin-label">
              Reason <span className="normal-case tracking-normal">(optional)</span>
            </label>
            <input
              id="content-reason"
              className="admin-input"
              value={contentReason}
              onChange={(event) => setContentReason(event.target.value)}
              maxLength={500}
              placeholder="Policy or safety reason"
            />
            {!contentReasonValid ? (
              <p className="mt-1 text-[11px] text-danger">The reason cannot exceed 500 characters.</p>
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <SecureActionButton
            label={`Hide ${contentLabel}`}
            pendingLabel="Hiding…"
            confirmTitle={`Hide this ${contentLabel}?`}
            confirmBody={`The ${contentLabel} ${content} will no longer be visible to members. The audit trail keeps who hid it and why.`}
            variant="danger"
            disabled={!contentValid || !contentReasonValid}
            action={() =>
              adminClientRequest(`${contentPath}/${content}/hide`, {
                method: 'POST',
                body: { reason: contentReason.trim() || undefined },
              })
            }
            onSuccess={() => setNotice(contentType === 'EVENT' ? 'Event hidden.' : 'Message hidden.')}
          />
          <SecureActionButton
            label={`Restore ${contentLabel}`}
            pendingLabel="Restoring…"
            confirmTitle={`Restore this ${contentLabel}?`}
            confirmBody={`The ${contentLabel} ${content} becomes visible to members again. The audit trail keeps the restore action.`}
            disabled={!contentValid}
            action={() => adminClientRequest(`${contentPath}/${content}/restore`, { method: 'POST', body: {} })}
            onSuccess={() => setNotice(contentType === 'EVENT' ? 'Event visible.' : 'Message visible.')}
          />
        </div>
      </section>

      <p className="text-xs leading-5 text-muted">
        These actions are separate from a report decision. Resolving a report can hide its target or suspend a member
        in one transaction; this screen is for a later correction or a direct enforcement action.
      </p>
    </div>
  );
}
