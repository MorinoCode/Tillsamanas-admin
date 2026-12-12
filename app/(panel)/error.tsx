'use client';

export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="admin-card border-danger/25 bg-danger-soft/40 p-7">
      <p className="admin-kicker text-danger">Unexpected error</p>
      <h1 className="mt-2 text-2xl font-semibold text-ink">This screen could not load.</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-ink/75">
        Reload the screen. If it still fails, sign out and sign in again. No action was sent by this error.
      </p>
      <button type="button" className="admin-btn-primary mt-5" onClick={reset}>
        Reload the screen
      </button>
    </div>
  );
}
