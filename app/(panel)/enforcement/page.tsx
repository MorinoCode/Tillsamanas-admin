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
        Suspend a member, lift a suspension, or hide and restore a reported event or message. These controls use the
        moderation API directly; use an ID from a report or the audit trail.
      </p>
      <p className="mt-2 max-w-3xl text-xs leading-5 text-muted">
        The backend does not expose a member directory or a content search endpoint, so this desk does not invent one.
        Every action needs a fresh password and authenticator code, and every action is audited.
      </p>

      <div className="mt-7">
        <EnforcementConsole />
      </div>
    </div>
  );
}
