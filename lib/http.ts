import { NextResponse } from 'next/server';
import { AdminApiError } from './backend';
import { SESSION_COOKIE } from './session';

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    if (
      process.env.NODE_ENV === 'production' &&
      !host.startsWith('localhost') &&
      !host.startsWith('127.0.0.1') &&
      parsed.protocol !== 'https:'
    ) {
      return false;
    }
    return parsed.host === host;
  } catch {
    return false;
  }
}

export const MAX_JSON_BODY_BYTES = 16 * 1024;

export function payloadTooLarge(): NextResponse {
  return NextResponse.json(
    { success: false, code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large.' },
    { status: 413, headers: { 'Cache-Control': 'no-store' } }
  );
}

export function invalidBody(): NextResponse {
  return NextResponse.json(
    { success: false, code: 'INVALID_BODY', message: 'Send a JSON body.' },
    { status: 400 }
  );
}

export type BoundedJsonResult =
  | { ok: true; body: unknown }
  | { ok: false; response: NextResponse };

/**
 * Reads a JSON request body with a hard byte cap, so unauthenticated routes
 * cannot buffer an unbounded payload before validation.
 */
export async function readBoundedJson(
  request: Request,
  maxBytes: number = MAX_JSON_BODY_BYTES
): Promise<BoundedJsonResult> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, response: payloadTooLarge() };
  }
  if (!request.body) {
    return { ok: false, response: invalidBody() };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, response: payloadTooLarge() };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, response: invalidBody() };
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const text = new TextDecoder().decode(bytes);
    return { ok: true, body: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, response: invalidBody() };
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

export function clearSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge: 0,
  };
}

export function expiredResponse(): NextResponse {
  const response = NextResponse.json(
    { success: false, code: 'SESSION_EXPIRED', message: 'Sign in again.' },
    { status: 401, headers: { 'Cache-Control': 'no-store' } }
  );
  response.cookies.set(SESSION_COOKIE, '', clearSessionCookieOptions());
  return response;
}

export function noStore(response: NextResponse): NextResponse {
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
