import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/login/LoginForm';
import { readSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string; denied?: string }>;
}) {
  const params = await searchParams;
  const session = await readSession();
  const forceSignIn = params.expired === '1' || params.denied === '1';
  if (session && !forceSignIn) redirect('/overview');

  return (
    <main className="min-h-screen lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-ink p-10 text-paper lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(135deg, rgba(255,255,255,0.25) 0, rgba(255,255,255,0.25) 1px, transparent 1px, transparent 18px)',
          }}
          aria-hidden="true"
        />
        <div className="relative">
          <p className="text-[11px] font-bold uppercase tracking-[0.32em] text-[#e7b66b]">Tillsamanas</p>
          <p className="mt-2 text-sm text-paper/60">Operations ledger · Stockholm</p>
        </div>
        <div className="relative max-w-lg">
          <p className="admin-kicker text-[#e7b66b]">Admin panel</p>
          <h2 className="mt-3 text-4xl font-semibold leading-[1.1] tracking-tight xl:text-5xl">
            One desk for the reports, appeals and sessions behind the community.
          </h2>
          <p className="mt-5 max-w-md text-sm leading-7 text-paper/65">
            This surface is separate from the member app. It uses a moderator account, a second factor and a short
            step-up window for destructive work.
          </p>
        </div>
        <p className="relative text-xs text-paper/40">Internal tool · noindex · audit trail enabled</p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-sm font-bold text-paper">
              T
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-saffron">Tillsamanas</p>
              <p className="text-sm font-semibold">Admin panel</p>
            </div>
          </div>
          <div className="admin-card p-6 sm:p-8">
            <LoginForm expired={params.expired === '1'} denied={params.denied === '1'} />
          </div>
        </div>
      </section>
    </main>
  );
}
