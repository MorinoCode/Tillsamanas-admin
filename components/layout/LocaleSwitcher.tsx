'use client';

import { useLocale, useTranslations } from 'next-intl';
import clsx from 'clsx';
import { LOCALES } from '@/lib/locale';

/**
 * Real links to the locale endpoint. The cookie stores only the language
 * preference; the endpoint validates the return path and never leaves the
 * admin origin.
 */
export function LocaleSwitcher({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const active = useLocale();
  const t = useTranslations('language');

  const linkClass = (current: boolean) =>
    clsx(
      'inline-flex min-h-9 items-center rounded-full px-2.5 text-xs font-bold transition',
      current
        ? tone === 'dark'
          ? 'bg-paper text-ink'
          : 'bg-ink text-paper'
        : tone === 'dark'
          ? 'text-paper/70 hover:bg-white/10 hover:text-paper'
          : 'text-muted hover:bg-raised hover:text-ink'
    );

  return (
    <div
      role="group"
      aria-label={t('label')}
      className={clsx(
        'inline-flex items-center gap-1 rounded-full border p-1',
        tone === 'dark' ? 'border-paper/20' : 'border-line bg-surface'
      )}
    >
      {LOCALES.map((locale) => {
        const current = active === locale;
        const href = `/api/locale?locale=${locale}`;
        return (
          <a
            key={locale}
            href={href}
            hrefLang={locale}
            lang={locale}
            aria-current={current ? 'true' : undefined}
            className={linkClass(current)}
            onClick={(event) => {
              event.preventDefault();
              const next = `${window.location.pathname}${window.location.search}`;
              window.location.assign(`${href}&next=${encodeURIComponent(next)}`);
            }}
          >
            {t(locale)}
          </a>
        );
      })}
    </div>
  );
}
