import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { localeDirection } from '@/lib/locale';
import { IconDefs } from '@/components/icons';
import './globals.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  return {
    title: {
      default: t('appTitle'),
      template: `%s · ${t('appTitle')}`,
    },
    description: t('appDescription'),
    robots: { index: false, follow: false },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  return (
    <html lang={locale} dir={localeDirection(locale)}>
      <body>
        {/* One gradient sheet for every 3D icon in the panel; see Icon3D.tsx. */}
        <IconDefs />
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
