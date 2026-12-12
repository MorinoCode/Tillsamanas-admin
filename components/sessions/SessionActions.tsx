'use client';

import { adminClientRequest } from '@/lib/client-api';
import { SecureActionButton } from '@/components/actions/SecureActionButton';

export function RevokeOtherSessionsButton({ count }: { count: number }) {
  return (
    <SecureActionButton
      label="Revoke all other sessions"
      pendingLabel="Revoking…"
      confirmTitle="Revoke every other session?"
      confirmBody={`${count} other ${count === 1 ? 'session' : 'sessions'} will lose access immediately. This browser stays signed in.`}
      variant="danger"
      secure={false}
      disabled={count === 0}
      action={() => adminClientRequest('auth/sessions/revoke-others', { method: 'POST', body: {} })}
    />
  );
}

export function RevokeSessionButton({ sessionId }: { sessionId: string }) {
  return (
    <SecureActionButton
      label="Revoke"
      pendingLabel="Revoking…"
      confirmTitle="Revoke this session?"
      confirmBody="That browser loses access on its next request."
      variant="danger"
      secure={false}
      action={() => adminClientRequest(`auth/sessions/${sessionId}/revoke`, { method: 'POST', body: {} })}
    />
  );
}
