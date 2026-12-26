'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { LogOut } from '@/components/icons';
import clsx from 'clsx';

export function SignOutButton({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const t = useTranslations('common');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const signOut = async () => {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/session/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error('Sign out failed');
      window.location.assign('/login');
    } catch {
      setError(t('signOutFailed'));
      setPending(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => void signOut()}
        disabled={pending}
        className={clsx(
          'inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition disabled:opacity-50',
          tone === 'dark'
            ? 'text-paper/75 hover:bg-white/10 hover:text-paper'
            : 'text-muted hover:bg-raised hover:text-ink'
        )}
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        {pending ? t('signingOut') : t('signOut')}
      </button>
      {error ? (
        <p role="alert" className={clsx('mt-1 text-xs', tone === 'dark' ? 'text-[#ffb4a8]' : 'text-danger')}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
