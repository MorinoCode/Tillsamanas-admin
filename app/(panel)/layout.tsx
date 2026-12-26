import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { readSession } from '@/lib/session';
import { AdminActionProvider } from '@/components/actions/AdminActionProvider';
import { SignOutButton } from '@/components/actions/SignOutButton';
import { AdminNav } from '@/components/layout/AdminNav';
import { LocaleSwitcher } from '@/components/layout/LocaleSwitcher';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('common');
  const session = await readSession();
  if (!session) redirect('/login');

  try {
    await backendRequest('/me', { token: session.token });
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 401) {
      redirect('/login?expired=1');
    }
    if (error instanceof AdminApiError && error.status === 403) {
      redirect('/login?denied=1');
    }
    // A temporary API outage must not hide the shell. Each page renders its own
    // retryable error, and sign-out stays available.
  }

  return (
    <AdminActionProvider>
      <div className="min-h-screen lg:grid lg:grid-cols-[16.5rem_1fr]">
        <a href="#admin-main" className="skip-link">
          {t('skipToContent')}
        </a>
        <aside className="hidden bg-ink p-5 text-paper lg:flex lg:flex-col">
          <Link href="/overview" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-paper/25 text-sm font-bold">
              T
            </span>
            <span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.24em] text-[#e7b66b] rtl:tracking-normal">
                Tillsamanas
              </span>
              <span className="block text-sm font-semibold">{t('adminDesk')}</span>
            </span>
          </Link>
          <AdminNav />
          <div className="mt-4">
            <LocaleSwitcher tone="dark" />
          </div>
          <div className="mt-auto border-t border-paper/15 pt-4">
            <p className="truncate text-sm font-semibold">{session.moderator.name}</p>
            <p className="truncate text-xs text-paper/45">{session.moderator.email}</p>
            <div className="mt-3">
              <SignOutButton />
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur lg:hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <Link href="/overview" className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-xs font-bold text-paper">
                  T
                </span>
                <span className="text-sm font-bold">{t('adminDesk')}</span>
              </Link>
              <div className="flex items-center gap-2">
                <span className="hidden max-w-[9rem] truncate text-xs text-muted sm:inline">
                  {session.moderator.email}
                </span>
                <SignOutButton tone="light" />
              </div>
            </div>
            <div className="flex items-center gap-2 border-b border-line ps-3 pe-2 lg:hidden">
              <AdminNav mobile />
              <LocaleSwitcher />
            </div>
          </header>

          <main id="admin-main" className="mx-auto w-full max-w-[88rem] px-4 py-7 sm:px-7 sm:py-9 xl:px-10">
            {children}
          </main>
        </div>
      </div>
    </AdminActionProvider>
  );
}
