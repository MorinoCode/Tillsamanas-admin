import { NextResponse } from 'next/server';
import { AdminApiError, backendRequest } from '@/lib/backend';
import {
  apiErrorResponse,
  clearSessionCookieOptions,
  forbiddenOrigin,
  isSameOrigin,
  noStore,
} from '@/lib/http';
import { readSession, SESSION_COOKIE } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  if (!isSameOrigin(request)) return forbiddenOrigin();
  const session = await readSession();
  if (session) {
    try {
      await backendRequest('/auth/logout', {
        method: 'POST',
        token: session.token,
        userAgent: request.headers.get('user-agent'),
      });
    } catch (error) {
      // A 401 means the backend session is already gone. Any other failure
      // (outage, 5xx, invalid response) must keep the sealed cookie so the
      // moderator can retry while the token still exists for revocation.
      if (!(error instanceof AdminApiError) || error.status !== 401) {
        return apiErrorResponse(error);
      }
    }
  }
  const response = NextResponse.json({ success: true }, { status: 200 });
  response.cookies.set(SESSION_COOKIE, '', clearSessionCookieOptions());
  return noStore(response);
}
