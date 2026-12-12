'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, X } from 'lucide-react';
import { adminClientRequest } from '@/lib/client-api';
import type { Appeal } from '@/lib/types';
import { SecureActionButton } from '@/components/actions/SecureActionButton';

export function AppealDecision({ appeal }: { appeal: Appeal }) {
  const router = useRouter();
  const [note, setNote] = useState('');

  if (appeal.status !== 'PENDING') {
    return (
      <div className="rounded-lg border border-line bg-paper/60 p-4 text-sm">
        <p className="font-semibold">This appeal is {appeal.status.toLowerCase()}.</p>
        <p className="mt-1 text-muted">{appeal.decisionNote || 'No decision note was recorded.'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="appeal-note" className="admin-label">
          Decision note <span className="normal-case tracking-normal">(optional)</span>
        </label>
        <textarea
          id="appeal-note"
          className="admin-input min-h-24 resize-y"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={2000}
          placeholder="Explain the decision for the audit trail."
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <SecureActionButton
          label="Accept appeal"
          pendingLabel="Accepting…"
          confirmTitle="Accept this appeal?"
          confirmBody="The suspension is lifted in the same transaction. The member receives the outcome email."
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
          label="Reject appeal"
          pendingLabel="Rejecting…"
          confirmTitle="Reject this appeal?"
          confirmBody="The suspension stays in place. The member receives the outcome email."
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
        A stale appeal cannot lift a newer suspension. The API returns a conflict instead.
        <X className="sr-only" aria-hidden="true" />
      </p>
    </div>
  );
}
