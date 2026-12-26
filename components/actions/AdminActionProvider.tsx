'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ClientApiError, errorMessage, isReauthRequired } from '@/lib/client-api';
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
  const t = useTranslations('reauth');
  const tErrors = useTranslations('errors');
  const [reauthOpen, setReauthOpen] = useState(false);
  const waitersRef = useRef<PendingReauth[]>([]);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!reauthOpen) {
      setPassword('');
      setError('');
      setPending(false);
    }
  }, [reauthOpen]);

  const flushWaiters = useCallback((outcome: { ok: true } | { ok: false; error: unknown }) => {
    const waiters = waitersRef.current;
    waitersRef.current = [];
    setReauthOpen(false);
    for (const waiter of waiters) {
      if (outcome.ok) waiter.resolve();
      else waiter.reject(outcome.error);
    }
  }, []);

  const runSecure = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T> => {
      try {
        return await action();
      } catch (caught) {
        if (!isReauthRequired(caught)) throw caught;
        await new Promise<void>((resolve, reject) => {
          waitersRef.current.push({ resolve, reject });
          setReauthOpen(true);
        });
        return action();
      }
    },
    []
  );

  const cancelReauth = useCallback(() => {
    flushWaiters({
      ok: false,
      error: new ClientApiError(0, 'REAUTH_CANCELLED', t('cancelled')),
    });
  }, [flushWaiters, t]);

  const submitReauth = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reauthOpen || pending) return;
    if (!password) {
      setError(t('emptyFields'));
      return;
    }
    setPending(true);
    setError('');
    try {
      const res = await fetch('/api/session/reauth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ password }),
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
          body.message || t('failed')
        );
      }
      flushWaiters({ ok: true });
      router.refresh();
    } catch (caught) {
      if (caught instanceof ClientApiError && caught.code === 'SESSION_EXPIRED') {
        flushWaiters({ ok: false, error: caught });
        router.push('/login?reason=expired');
        return;
      }
      setError(
        caught instanceof ClientApiError && caught.status === 401
          ? t('rejected')
          : errorMessage(caught, tErrors)
      );
      setPending(false);
    }
  };

  return (
    <Context.Provider value={{ runSecure }}>
      {children}
      <ConfirmDialog
        open={reauthOpen}
        title={t('title')}
        description={t('description')}
        confirmLabel={pending ? t('checking') : t('confirm')}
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
              {t('password')}
            </label>
            <input
              ref={passwordRef}
              id="reauth-password"
              type="password"
              dir="ltr"
              autoComplete="current-password"
              className="admin-input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={pending}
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
