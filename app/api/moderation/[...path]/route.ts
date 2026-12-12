import { NextResponse } from 'next/server';
import { AdminApiError, backendRequest } from '@/lib/backend';
import { apiErrorResponse, expiredResponse, forbiddenOrigin, isSameOrigin, noStore } from '@/lib/http';
import { normalizeModerationPath } from '@/lib/paths';
import { readSession, SESSION_COOKIE } from '@/lib/session';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ path: string[] }> };

async function handle(request: Request, context: Context): Promise<NextResponse> {
  const method = request.method.toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    return NextResponse.json(
      { success: false, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed.' },
      { status: 405 }
    );
  }
  if (method === 'POST' && !isSameOrigin(request)) return forbiddenOrigin();

  const session = await readSession();
  if (!session) return expiredResponse();

  const path = normalizeModerationPath((await context.params).path);
  if (!path) {
    return NextResponse.json(
      { success: false, code: 'NOT_FOUND', message: 'Unknown admin endpoint.' },
      { status: 404 }
    );
  }

  let body: unknown;
  if (method === 'POST') {
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, code: 'INVALID_BODY', message: 'Send a JSON body.' },
        { status: 400 }
      );
    }
  }

  try {
    const query = new URL(request.url).search;
    const result = await backendRequest(`${path}${query}`, {
      method,
      token: session.token,
      body,
      userAgent: request.headers.get('user-agent'),
    });
    const response = NextResponse.json(result, { status: 200 });
    if (result.success === false) {
      // backendRequest normally throws for this; keep the guard for a future
      // endpoint that returns a 200 failure envelope.
      response.headers.set('Cache-Control', 'no-store');
      return response;
    }
    return noStore(response);
  } catch (error) {
    if (!(error instanceof AdminApiError)) {
      console.error('Moderation proxy request failed', error);
    }
    if (error instanceof AdminApiError && error.status === 401) {
      const response = expiredResponse();
      response.cookies.set(SESSION_COOKIE, '', { maxAge: 0, path: '/' });
      return response;
    }
    return apiErrorResponse(error);
  }
}

export async function GET(request: Request, context: Context): Promise<NextResponse> {
  return handle(request, context);
}

export async function POST(request: Request, context: Context): Promise<NextResponse> {
  return handle(request, context);
}
