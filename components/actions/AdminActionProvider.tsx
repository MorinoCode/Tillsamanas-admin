'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ClientApiError, actionErrorMessage, isReauthRequired } from '@/lib/client-api';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface SecureActionContext {
  runSecure: <T>(action: () => Promise<T>) => Promise<T>;
}

const Context = createContext<SecureActionContext | null>(null);

interface PendingReauth {
  resolve: () => void;
  reject: (error: unknown) => void;
}

export function AdminActionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [reauth, setReauth] = useState<PendingReauth | null>(null);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!reauth) {
      setPassword('');
      setCode('');
      setError('');
      setPending(false);
    }
  }, [reauth]);

  const runSecure = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T> => {
      try {
        return await action();
      } catch (caught) {
        if (!isReauthRequired(caught)) throw caught;
        await new Promise<void>((resolve, reject) => {
          setReauth({ resolve, reject });
        });
        return action();
      }
    },
    []
  );

  const cancelReauth = useCallback(() => {
    reauth?.reject(new ClientApiError(0, 'REAUTH_CANCELLED', 'Re-authentication cancelled.'));
    setReauth(null);
  }, [reauth]);

  const submitReauth = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reauth || pending) return;
    if (!password || !code.trim()) {
      setError('Enter your password and authenticator code.');
      return;
    }
    setPending(true);
    setError('');
    try {
      const res = await fetch('/api/session/reauth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ password, code: code.trim() }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        code?: string;
      };
      if (!res.ok || body.success === false) {
        throw new ClientApiError(
          res.status,
          body.code || 'REAUTH_FAILED',
          body.message || 'Re-authentication failed.'
        );
      }
      reauth.resolve();
      setReauth(null);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ClientApiError && caught.status === 401 && caught.code !== 'SESSION_EXPIRED'
          ? 'The password or authenticator code was not accepted.'
          : actionErrorMessage(caught)
      );
      setPending(false);
    }
  };

  return (
    <Context.Provider value={{ runSecure }}>
      {children}
      <ConfirmDialog
        open={Boolean(reauth)}
        title="Confirm this action"
        description="Enter your password and a fresh authenticator code. This permission lasts five minutes."
        confirmLabel={pending ? 'Checking…' : 'Confirm'}
        pending={pending}
        initialFocus={passwordRef}
        onConfirm={() => {
          const form = document.getElementById('reauth-form') as HTMLFormElement | null;
          form?.requestSubmit();
        }}
        onCancel={cancelReauth}
      >
        <form id="reauth-form" onSubmit={submitReauth} className="space-y-3">
          <div>
            <label htmlFor="reauth-password" className="admin-label">
              Password
            </label>
            <input
              ref={passwordRef}
              id="reauth-password"
              type="password"
              autoComplete="current-password"
              className="admin-input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={pending}
            />
          </div>
          <div>
            <label htmlFor="reauth-code" className="admin-label">
              Authenticator or recovery code
            </label>
            <input
              id="reauth-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              className="admin-input font-mono tracking-[0.16em]"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              disabled={pending}
              maxLength={32}
              aria-describedby={error ? 'reauth-error' : undefined}
            />
          </div>
          {error ? (
            <p id="reauth-error" role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
              {error}
            </p>
          ) : null}
        </form>
      </ConfirmDialog>
    </Context.Provider>
  );
}

export function useAdminAction(): SecureActionContext {
  const value = useContext(Context);
  if (!value) throw new Error('useAdminAction must be used inside AdminActionProvider');
  return value;
}
