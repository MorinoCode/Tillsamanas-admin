import Link from 'next/link';

export function EmptyState({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="admin-kicker">Clear queue</p>
      <h2 className="mt-2 text-xl font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{body}</p>
    </div>
  );
}

export function SectionError({
  message,
  retryHref,
}: {
  message: string;
  retryHref?: string;
}) {
  return (
    <div role="alert" className="px-6 py-10 text-center">
      <p className="admin-kicker text-danger">Section unavailable</p>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-ink/75">{message}</p>
      {retryHref ? (
        <Link href={retryHref} className="admin-link mt-3 inline-block text-sm">
          Try again
        </Link>
      ) : null}
    </div>
  );
}

export function ErrorState({
  message,
  retryHref,
}: {
  message: string;
  retryHref?: string;
}) {
  return (
    <div role="alert" className="admin-card border-danger/25 bg-danger-soft/50 px-6 py-8">
      <p className="admin-kicker text-danger">Request failed</p>
      <h2 className="mt-2 text-xl font-semibold text-ink">The admin API did not answer.</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/75">{message}</p>
      {retryHref ? (
        <Link href={retryHref} className="admin-link mt-4 inline-block text-sm">
          Try again
        </Link>
      ) : null}
    </div>
  );
}
