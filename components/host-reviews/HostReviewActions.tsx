'use client';

import { adminClientRequest } from '@/lib/client-api';
import { SecureActionButton } from '@/components/actions/SecureActionButton';

export function HostReviewActions({ reviewId }: { reviewId: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <SecureActionButton
        label="Approve hosting"
        pendingLabel="Approving…"
        confirmTitle="Approve this host?"
        confirmBody="The member receives hosting permission and a notification."
        variant="primary"
        action={() => adminClientRequest(`host-reviews/${reviewId}/approve`, { method: 'POST', body: {} })}
      />
      <SecureActionButton
        label="Reject"
        pendingLabel="Rejecting…"
        confirmTitle="Reject this host request?"
        confirmBody="The member is notified. A previous hosting permission is not removed."
        variant="danger"
        action={() => adminClientRequest(`host-reviews/${reviewId}/reject`, { method: 'POST', body: {} })}
      />
    </div>
  );
}
