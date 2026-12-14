'use client';

import { useState } from 'react';
import { KeyRound, Loader2, ShieldCheck } from 'lucide-react';

interface LoginData {
  mfaRequired?: boolean;
  challengeToken?: string;
  expiresInSeconds?: number;
}

function loginError(status: number, code: string, message: string, step: 'password' | 'mfa'): string {
  if (status === 401) {
    return step === 'mfa'
      ? 'The code was not accepted, or the five-minute challenge expired. Start again.'
      : 'The email or password is not correct.';
  }
  if (code === 'MFA_ENROLLMENT_REQUIRED') {
    return 'This account has no authenticator yet. Ask an operator to enroll it.';
  }
  if (status === 403) return 'This network is not allowed to open the admin panel.';
  if (status === 429) return 'Too many attempts. Wait a minute and try again.';
  if (status >= 500) return 'The admin API is unavailable. Try again.';
  return message || 'Sign-in failed.';
}

export function LoginForm({ expired, denied = false }: { expired: boolean; denied?: boolean }) {
  const [step, setStep] = useState<'password' | 'mfa'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState(
    denied
      ? 'This account does not have access to the admin desk. Ask an operator to check the moderator role.'
      : expired
        ? 'Your session expired. Sign in again.'
        : ''
  );
  const [pending, setPending] = useState(false);

  const submitPassword = async (event: React.FormEvent) => {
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
        data?: LoginData;
        message?: string;
        code?: string;
      };
      if (!response.ok || body.success === false || !body.data) {
        throw {
          status: response.status,
          code: body.code || 'LOGIN_FAILED',
          message: body.message || 'Sign-in failed.',
        };
      }
      if (!body.data.mfaRequired || !body.data.challengeToken) {
        throw { status: 502, code: 'INVALID_RESPONSE', message: 'The sign-in response was incomplete.' };
      }
      setChallengeToken(body.data.challengeToken);
      setStep('mfa');
      setPassword('');
    } catch (caught) {
      const failure = caught as { status?: number; code?: string; message?: string };
      setError(loginError(failure.status || 0, failure.code || '', failure.message || '', 'password'));
    } finally {
      setPending(false);
    }
  };

  const submitMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/session/mfa', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ challengeToken, code: code.trim() }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        code?: string;
      };
      if (!response.ok || body.success === false) {
        throw {
          status: response.status,
          code: body.code || 'MFA_FAILED',
          message: body.message || 'The authenticator code was not accepted.',
        };
      }
      window.location.assign('/overview');
    } catch (caught) {
      const failure = caught as { status?: number; code?: string; message?: string };
      setError(loginError(failure.status || 0, failure.code || '', failure.message || '', 'mfa'));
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
          <p className="admin-kicker">Restricted operations</p>
          <p className="text-sm text-muted">Moderator sign-in</p>
        </div>
      </div>

      <h1 className="admin-heading">Open the admin desk</h1>
      <p className="mt-3 max-w-sm text-sm leading-6 text-muted">
        {step === 'password'
          ? 'Use your moderator account. The next step asks for an authenticator code.'
          : 'Enter the six-digit code from your authenticator, or one unused recovery code.'}
      </p>

      <form onSubmit={step === 'password' ? submitPassword : submitMfa} className="mt-7 space-y-4" noValidate>
        {step === 'password' ? (
          <>
            <div>
              <label htmlFor="admin-email" className="admin-label">
                Email
              </label>
              <input
                id="admin-email"
                type="email"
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
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                className="admin-input"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={pending}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </div>
          </>
        ) : (
          <>
            <div className="rounded-lg border border-brand/20 bg-brand-soft/60 px-3 py-2.5 text-sm text-[#0b5f59]">
              Password accepted for <strong>{email}</strong>. The challenge expires in five minutes.
            </div>
            <div>
              <label htmlFor="admin-code" className="admin-label">
                Authenticator or recovery code
              </label>
              <input
                id="admin-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                className="admin-input font-mono text-base tracking-[0.2em]"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                required
                autoFocus
                maxLength={32}
                disabled={pending}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </div>
          </>
        )}

        {error ? (
          <p id="login-error" role="alert" className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-sm leading-5 text-danger">
            {error}
          </p>
        ) : null}

        <button type="submit" className="admin-btn-primary w-full" disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Checking…
            </>
          ) : step === 'password' ? (
            <>
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Continue
            </>
          ) : (
            'Open admin desk'
          )}
        </button>

        {step === 'mfa' ? (
          <button
            type="button"
            className="admin-btn-secondary w-full"
            disabled={pending}
            onClick={() => {
              setStep('password');
              setCode('');
              setError('');
              setChallengeToken('');
            }}
          >
            Use another account
          </button>
        ) : null}
      </form>

      <p className="mt-6 text-xs leading-5 text-muted">
        Access is limited to approved operators. Every sign-in and decision is recorded in the audit log.
      </p>
    </div>
  );
}
