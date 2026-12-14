'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import {
  Activity,
  ClipboardList,
  Gavel,
  LayoutDashboard,
  MonitorSmartphone,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

const items = [
  { href: '/overview', label: 'Overview', icon: LayoutDashboard },
  { href: '/reports', label: 'Reports', icon: ClipboardList },
  { href: '/enforcement', label: 'Enforcement', icon: ShieldAlert },
  { href: '/appeals', label: 'Appeals', icon: Gavel },
  { href: '/host-reviews', label: 'Host reviews', icon: ShieldCheck },
  { href: '/sessions', label: 'Sessions', icon: MonitorSmartphone },
  { href: '/audit', label: 'Audit', icon: Activity },
];

export function AdminNav({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  if (mobile) {
    return (
      <nav aria-label="Admin sections" className="admin-scroll flex gap-1 overflow-x-auto border-b border-line px-3 py-2 lg:hidden">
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
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Admin sections" className="mt-8 space-y-1">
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
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
