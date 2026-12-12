import { NextResponse } from 'next/server';
import { AdminApiError } from './backend';
import { SESSION_COOKIE } from './session';

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function forbiddenOrigin(): NextResponse {
  return NextResponse.json(
    { success: false, code: 'CSRF_REJECTED', message: 'The request origin is not allowed.' },
    { status: 403 }
  );
}

export function apiErrorResponse(error: unknown): NextResponse {
  if (error instanceof AdminApiError) {
    return NextResponse.json(
      { success: false, code: error.code, message: error.message },
      { status: error.status, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  return NextResponse.json(
    { success: false, code: 'ADMIN_INTERNAL_ERROR', message: 'The admin request failed.' },
    { status: 500, headers: { 'Cache-Control': 'no-store' } }
  );
}

export function expiredResponse(): NextResponse {
  const response = NextResponse.json(
    { success: false, code: 'SESSION_EXPIRED', message: 'Sign in again.' },
    { status: 401, headers: { 'Cache-Control': 'no-store' } }
  );
  response.cookies.set(SESSION_COOKIE, '', { maxAge: 0, path: '/' });
  return response;
}

export function noStore(response: NextResponse): NextResponse {
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
