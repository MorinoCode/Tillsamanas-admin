'use client';

import { useTranslations } from 'next-intl';

export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations('panelError');
  return (
    <div role="alert" className="admin-card border-danger/25 bg-danger-soft/40 p-7">
      <p className="admin-kicker text-danger">{t('kicker')}</p>
      <h1 className="mt-2 text-2xl font-semibold text-ink">{t('title')}</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-ink/75">{t('body')}</p>
      <button type="button" className="admin-btn-primary mt-5" onClick={reset}>
        {t('reload')}
      </button>
    </div>
  );
}
