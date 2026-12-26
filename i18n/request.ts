import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isLocale,
  localeFromAcceptLanguage,
} from '../lib/locale';

export default getRequestConfig(async () => {
  const [store, headerList] = await Promise.all([cookies(), headers()]);
  const saved = store.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(saved)
    ? saved
    : (localeFromAcceptLanguage(headerList.get('accept-language')) ?? DEFAULT_LOCALE);
  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
