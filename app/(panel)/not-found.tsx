import Link from 'next/link';

export default function PanelNotFound() {
  return (
    <div className="admin-card p-8">
      <p className="admin-kicker">Not found</p>
      <h1 className="mt-2 text-2xl font-semibold">That record does not exist.</h1>
      <p className="mt-2 max-w-lg text-sm leading-6 text-muted">
        It may have been removed, or the link may be old. No data was changed.
      </p>
      <Link href="/overview" className="admin-btn-primary mt-5">
        Back to overview
      </Link>
    </div>
  );
}
