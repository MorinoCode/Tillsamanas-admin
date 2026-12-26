import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isLocale,
  localeDirection,
  localeFromAcceptLanguage,
  resolveLocale,
  safeNextPath,
} from '@/lib/locale';
import { GET } from '@/app/api/locale/route';

describe('locale helpers', () => {
  it('accepts only supported locales and falls back to English', () => {
    expect(isLocale('fa')).toBe(true);
    expect(isLocale('en')).toBe(true);
    expect(isLocale('sv')).toBe(false);
    expect(isLocale(null)).toBe(false);
    expect(isLocale(5)).toBe(false);
    expect(resolveLocale('fa')).toBe('fa');
    expect(resolveLocale('de')).toBe(DEFAULT_LOCALE);
    expect(resolveLocale(undefined)).toBe(DEFAULT_LOCALE);
  });

  it('maps locales to text direction', () => {
    expect(localeDirection('fa')).toBe('rtl');
    expect(localeDirection('en')).toBe('ltr');
  });

  it('keeps only same-origin paths for the return URL', () => {
    expect(safeNextPath('/reports?queue=urgent')).toBe('/reports?queue=urgent');
    expect(safeNextPath(null)).toBe('/');
    expect(safeNextPath(42)).toBe('/');
    expect(safeNextPath('reports')).toBe('/');
    expect(safeNextPath('//evil.test')).toBe('/');
    expect(safeNextPath('/\\evil.test')).toBe('/');
    expect(safeNextPath('https://evil.test')).toBe('/');
    expect(safeNextPath('/reports\r\nX: y')).toBe('/');
    expect(safeNextPath('bad', '/login')).toBe('/login');
  });

  it('negotiates the browser language when no choice is saved', () => {
    expect(localeFromAcceptLanguage(null)).toBeNull();
    expect(localeFromAcceptLanguage(undefined)).toBeNull();
    expect(localeFromAcceptLanguage('')).toBeNull();
    expect(localeFromAcceptLanguage('sv-SE,de;q=0.8')).toBeNull();
    expect(localeFromAcceptLanguage(',;q=0.5')).toBeNull();
    expect(localeFromAcceptLanguage('fa-IR,en;q=0.9')).toBe('fa');
    expect(localeFromAcceptLanguage('fa_IR')).toBe('fa');
    expect(localeFromAcceptLanguage('de;q=1.0, fa;q=0.8, en;q=0.7')).toBe('fa');
    expect(localeFromAcceptLanguage('fa;q=0.5, en;q=0.5')).toBe('fa');
    expect(localeFromAcceptLanguage('en;q=0.5, fa;q=0.5')).toBe('en');
    expect(localeFromAcceptLanguage('fa;q=0, en;q=0.4')).toBe('en');
    expect(localeFromAcceptLanguage('fa;q=abc, en;q=0.2')).toBe('en');
    expect(localeFromAcceptLanguage('fa;q;level=1, en;q=0.3')).toBe('en');
    expect(localeFromAcceptLanguage('fa;q=2')).toBe('fa');
    expect(localeFromAcceptLanguage('sv;q=1, en-GB;q=0.5, fa;q=0.1')).toBe('en');
    expect(localeFromAcceptLanguage('fa;level=1;q=0.6')).toBe('fa');
  });
});

describe('locale route', () => {
  it('stores the choice and redirects to the validated path', () => {
    const response = GET(
      new Request('http://admin.test/api/locale?locale=fa&next=%2Freports%3Fqueue%3Durgent')
    );
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('/reports?queue=urgent');
    expect(response.headers.get('cache-control')).toBe('no-store');
    const cookie = response.cookies.get(LOCALE_COOKIE);
    expect(cookie?.value).toBe('fa');
    expect(cookie?.sameSite).toBe('lax');
    expect(cookie?.httpOnly).not.toBe(true);
    expect(cookie?.path).toBe('/');
  });

  it('refuses an external return URL and lets unknown locales fall back', () => {
    const response = GET(
      new Request('http://admin.test/api/locale?locale=sv&next=https%3A%2F%2Fevil.test')
    );
    expect(response.headers.get('location')).toBe('/');
    expect(response.cookies.get(LOCALE_COOKIE)?.value).toBe('en');
  });

  it('keeps the redirect on the host the browser used', () => {
    const response = GET(
      new Request('http://localhost:3455/api/locale?locale=fa&next=%2Flogin', {
        headers: { host: '127.0.0.1:3455' },
      })
    );
    expect(response.headers.get('location')).toBe('/login');
    expect(response.headers.get('location')).not.toContain('//');
  });
});
