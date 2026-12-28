'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import clsx from 'clsx';
import {
  Activity,
  ClipboardList,
  Gavel,
  Home,
  LayoutDashboard,
  MonitorSmartphone,
  ShieldAlert,
  ShieldCheck,
  Users,
} from '@/components/icons';

const items = [
  { href: '/overview', key: 'overview', icon: LayoutDashboard },
  { href: '/reports', key: 'reports', icon: ClipboardList },
  { href: '/enforcement', key: 'enforcement', icon: ShieldAlert },
  { href: '/appeals', key: 'appeals', icon: Gavel },
  { href: '/host-reviews', key: 'hostReviews', icon: ShieldCheck },
  { href: '/home-cards', key: 'homeCards', icon: Home },
  { href: '/home-members', key: 'homeMembers', icon: Users },
  { href: '/sessions', key: 'sessions', icon: MonitorSmartphone },
  { href: '/audit', key: 'audit', icon: Activity },
] as const;

export function AdminNav({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  const t = useTranslations('nav');

  if (mobile) {
    return (
      <nav aria-label={t('label')} className="admin-scroll flex min-w-0 flex-1 gap-1 overflow-x-auto py-1">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={clsx(
                'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-xs font-bold',
                active ? 'bg-ink text-paper' : 'text-muted hover:bg-raised hover:text-ink'
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {t(item.key)}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label={t('label')} className="mt-8 space-y-1">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={clsx(
              'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition',
              active ? 'bg-paper text-ink shadow-sm' : 'text-paper/65 hover:bg-white/10 hover:text-paper'
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {t(item.key)}
          </Link>
        );
      })}
    </nav>
  );
}
