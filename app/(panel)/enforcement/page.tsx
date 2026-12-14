import { requireModerator } from '@/lib/server-auth';
import { EnforcementConsole } from '@/components/enforcement/EnforcementConsole';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Enforcement' };

export default async function EnforcementPage() {
  await requireModerator();

  return (
    <div>
      <p className="admin-kicker">Direct action</p>
      <h1 className="admin-heading mt-1">Members and content</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
        Search for a member by name, email or exact ID, then suspend or lift a suspension. Event and message actions
        use an ID from a report or the audit trail.
      </p>
      <p className="mt-2 max-w-3xl text-xs leading-5 text-muted">
        The search is read-only and does not write an audit row. Suspending, unsuspending, hiding and restoring require a
        fresh password and authenticator code, and every action is audited.
      </p>

      <div className="mt-7">
        <EnforcementConsole />
      </div>
    </div>
  );
}
