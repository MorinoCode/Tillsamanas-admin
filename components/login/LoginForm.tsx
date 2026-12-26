'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { KeyRound, Loader2, ShieldCheck } from '@/components/icons';

type LoginErrorKey =
  | 'unreachable'
  | 'wrongCredentials'
  | 'invalidInput'
  | 'networkDenied'
  | 'tooMany'
  | 'apiUnavailable'
  | 'signInFailed';

function loginError(
  status: number,
  t: (key: LoginErrorKey) => string
): string {
  if (status === 0) return t('unreachable');
  if (status === 401) return t('wrongCredentials');
  if (status === 400) return t('invalidInput');
  if (status === 403) return t('networkDenied');
  if (status === 429) return t('tooMany');
  if (status >= 500) return t('apiUnavailable');
  return t('signInFailed');
}

export function LoginForm({ expired, denied = false }: { expired: boolean; denied?: boolean }) {
  const t = useTranslations('login.form');
  const tErrors = useTranslations('login.errors');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(
    denied ? tErrors('denied') : expired ? tErrors('expired') : ''
  );
  const [pending, setPending] = useState(false);

  const submitLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/session/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        code?: string;
      };
      if (!response.ok || body.success === false) {
        throw {
          status: response.status,
          code: body.code || 'LOGIN_FAILED',
          message: body.message || tErrors('signInFailed'),
        };
      }
      window.location.assign('/overview');
    } catch (caught) {
      const failure = caught as { status?: number };
      setError(loginError(failure.status || 0, tErrors));
      setPending(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </span>
        <div>
          <p className="admin-kicker">{t('kicker')}</p>
          <p className="text-sm text-muted">{t('subtitle')}</p>
        </div>
      </div>

      <h1 className="admin-heading">{t('title')}</h1>
      <p className="mt-3 max-w-sm text-sm leading-6 text-muted">
        {t('introPassword')}
      </p>

      <form onSubmit={submitLogin} className="mt-7 space-y-4" noValidate>
        <div>
          <label htmlFor="admin-email" className="admin-label">
            {t('email')}
          </label>
          <input
            id="admin-email"
            type="email"
            dir="ltr"
            autoComplete="username"
            className="admin-input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={pending}
            aria-describedby={error ? 'login-error' : undefined}
          />
        </div>
        <div>
          <label htmlFor="admin-password" className="admin-label">
            {t('password')}
          </label>
          <input
            id="admin-password"
            type="password"
            dir="ltr"
            autoComplete="current-password"
            className="admin-input"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            disabled={pending}
            aria-describedby={error ? 'login-error' : undefined}
          />
        </div>

        {error ? (
          <p id="login-error" role="alert" className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-sm leading-5 text-danger">
            {error}
          </p>
        ) : null}

        <button type="submit" className="admin-btn-primary w-full" disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {t('checking')}
            </>
          ) : (
            <>
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {t('openDesk')}
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-xs leading-5 text-muted">{t('footnote')}</p>
    </div>
  );
}
