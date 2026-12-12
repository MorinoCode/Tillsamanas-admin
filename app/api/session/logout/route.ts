import { NextResponse } from 'next/server';
import { backendRequest } from '@/lib/backend';
import { forbiddenOrigin, isSameOrigin, noStore } from '@/lib/http';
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
    } catch {
      // Clear the local cookie even when the API is down. The server session
      // still has its own short TTL, and the operator can revoke it later.
    }
  }
  const response = NextResponse.json({ success: true }, { status: 200 });
  response.cookies.set(SESSION_COOKIE, '', { maxAge: 0, path: '/' });
  return noStore(response);
}
