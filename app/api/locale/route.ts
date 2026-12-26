import { NextResponse } from 'next/server';
import { noStore } from '@/lib/http';
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, resolveLocale, safeNextPath } from '@/lib/locale';

export const dynamic = 'force-dynamic';

/**
 * Saves the operator's language choice in a non-sensitive preference cookie and
 * sends the browser back to the page it came from. The next request reads the
 * cookie through the next-intl request config.
 *
 * The redirect is host-relative so the browser stays on the exact host and
 * scheme it used. Next's request URL reports localhost in development, and an
 * absolute redirect would move an operator on 127.0.0.1 to another host, where
 * the language cookie would not be sent.
 */
export function GET(request: Request): NextResponse {
  const url = new URL(request.url);
  const locale = resolveLocale(url.searchParams.get('locale'));
  const next = safeNextPath(url.searchParams.get('next'));
  const response = new NextResponse(null, {
    status: 307,
    headers: { Location: next },
  });
  response.cookies.set(LOCALE_COOKIE, locale, {
    path: '/',
    maxAge: LOCALE_COOKIE_MAX_AGE,
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
  });
  return noStore(response);
}
