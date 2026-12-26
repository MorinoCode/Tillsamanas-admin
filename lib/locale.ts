export const LOCALES = ['en', 'fa'] as const;
export type AppLocale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = 'en';
export const LOCALE_COOKIE = 'NEXT_LOCALE';
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is AppLocale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function resolveLocale(value: unknown): AppLocale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export function localeDirection(locale: AppLocale): 'rtl' | 'ltr' {
  return locale === 'fa' ? 'rtl' : 'ltr';
}

/**
 * The locale switcher redirects back to a panel path. Only same-origin
 * absolute paths are accepted so the endpoint can never become an open
 * redirect.
 */
export function safeNextPath(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string') return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  return value;
}

/**
 * Picks the best supported language from an Accept-Language header. Used only
 * when the operator has not saved a choice yet; quality values and their order
 * follow the HTTP content-negotiation rules (q=0 refuses a language).
 */
export function localeFromAcceptLanguage(header: string | null | undefined): AppLocale | null {
  if (!header) return null;
  const ranges = header
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';');
      let quality = 1;
      for (const param of params) {
        const [key, raw] = param.trim().split('=');
        if (key.trim().toLowerCase() !== 'q') continue;
        const parsed = Number.parseFloat(raw ?? '');
        quality = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 0), 1) : 0;
      }
      return { tag: tag.trim().toLowerCase().split(/[-_]/)[0], quality, index };
    })
    .filter((range) => range.tag && range.quality > 0)
    .sort((left, right) => right.quality - left.quality || left.index - right.index);
  for (const range of ranges) {
    if (isLocale(range.tag)) return range.tag;
  }
  return null;
}
