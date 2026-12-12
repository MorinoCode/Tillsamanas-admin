'use client';

import { useState } from 'react';
import { LogOut } from 'lucide-react';

export function SignOutButton() {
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
      setError('Could not sign out. Try again.');
      setPending(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => void signOut()}
        disabled={pending}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-paper/75 transition hover:bg-white/10 hover:text-paper disabled:opacity-50"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        {pending ? 'Signing out…' : 'Sign out'}
      </button>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-[#ffb4a8]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
