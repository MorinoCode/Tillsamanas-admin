import { DEFAULT_LOCALE, type AppLocale } from './locale';

const dateFormatters: Record<AppLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Stockholm',
  }),
  fa: new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Stockholm',
  }),
};

const relativeFormatters: Record<AppLocale, Intl.RelativeTimeFormat> = {
  en: new Intl.RelativeTimeFormat('en', { numeric: 'auto' }),
  fa: new Intl.RelativeTimeFormat('fa', { numeric: 'auto' }),
};

export function formatDate(
  value: string | null | undefined,
  locale: AppLocale = DEFAULT_LOCALE
): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : dateFormatters[locale].format(date);
}

export function formatRelative(
  value: string | null | undefined,
  locale: AppLocale = DEFAULT_LOCALE
): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const minutes = Math.round((date.getTime() - Date.now()) / 60_000);
  const formatter = relativeFormatters[locale];
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 48) return formatter.format(hours, 'hour');
  return formatter.format(Math.round(hours / 24), 'day');
}

export function shortId(value: string): string {
  return value.length > 12 ? `${value.slice(0, 8)}…` : value;
}

export function personName(
  person: { name: string | null; email: string } | null,
  unknownLabel = 'Unknown member'
): string {
  return person?.name || person?.email || unknownLabel;
}
