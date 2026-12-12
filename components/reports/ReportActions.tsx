'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Eye, X } from 'lucide-react';
import { adminClientRequest } from '@/lib/client-api';
import type { Report } from '@/lib/types';
import { SecureActionButton } from '@/components/actions/SecureActionButton';

export function ReportActions({ report }: { report: Report }) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [hideTarget, setHideTarget] = useState(false);
  const [suspend, setSuspend] = useState(report.targetType === 'PROFILE');
  const [suspendDays, setSuspendDays] = useState(7);
  const [suspendReason, setSuspendReason] = useState('');
  const [dismissNote, setDismissNote] = useState('');

  const afterDecision = () => router.push('/reports');

  return (
    <div className="space-y-6">
      {!report.readAt ? (
        <div className="rounded-lg border border-saffron/25 bg-saffron-soft/40 p-4">
          <p className="text-sm font-semibold text-[#7c3a06]">This report is still unread.</p>
          <p className="mt-1 text-xs leading-5 text-[#7c3a06]/80">
            Marking it read moves it out of the unread queue. Opening the detail alone does not claim it.
          </p>
          <div className="mt-3">
            <SecureActionButton
              label="Mark read"
              pendingLabel="Marking…"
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
              <h2 className="text-lg font-semibold">Resolve the report</h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                Send the reporter an outcome. Hiding and suspension stay internal.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="resolution-note" className="admin-label">
                Resolution note <span className="normal-case tracking-normal">(optional)</span>
              </label>
              <textarea
                id="resolution-note"
                className="admin-input min-h-24 resize-y"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={2000}
                placeholder="What did you decide?"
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
                Hide the {report.targetType === 'MESSAGE' ? 'message' : 'event'} as part of this decision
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
                    Suspend the target member
                  </label>
                ) : (
                  <p className="text-sm font-semibold">A profile report also suspends the member.</p>
                )}
                {suspend ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-[7rem_1fr]">
                    <div>
                      <label htmlFor="suspend-days" className="admin-label">
                        Days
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
                        Internal suspension reason
                      </label>
                      <input
                        id="suspend-reason"
                        className="admin-input"
                        value={suspendReason}
                        onChange={(event) => setSuspendReason(event.target.value)}
                        maxLength={500}
                        placeholder="Safety review"
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <SecureActionButton
              label="Resolve report"
              pendingLabel="Resolving…"
              confirmTitle="Resolve this report?"
              confirmBody={
                <span>
                  The reporter will receive the outcome. {hideTarget ? 'The target will be hidden. ' : ''}
                  {report.targetType === 'PROFILE' || suspend
                    ? `The member will be suspended for ${suspendDays} days.`
                    : 'No suspension will be applied.'}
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
              <h2 className="text-lg font-semibold">Dismiss the report</h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                No enforcement. The reporter still learns that the report was reviewed.
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="dismiss-note" className="admin-label">
                Internal note <span className="normal-case tracking-normal">(optional)</span>
              </label>
              <textarea
                id="dismiss-note"
                className="admin-input min-h-24 resize-y"
                value={dismissNote}
                onChange={(event) => setDismissNote(event.target.value)}
                maxLength={2000}
                placeholder="Why is no action needed?"
              />
            </div>
            <SecureActionButton
              label="Dismiss report"
              pendingLabel="Dismissing…"
              confirmTitle="Dismiss this report?"
              confirmBody="No member will be hidden or suspended. The decision is audited and the reporter receives an outcome."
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
          Evidence is loaded separately, on purpose. Do not open it unless the decision needs it.
        </p>
      </div>
    </div>
  );
}
