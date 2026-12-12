import { NextResponse } from 'next/server';
import { z } from 'zod';
import { backendRequest } from '@/lib/backend';
import { apiErrorResponse, forbiddenOrigin, isSameOrigin } from '@/lib/http';
import { createSession, sealSession, sessionCookieOptions, SESSION_COOKIE } from '@/lib/session';
import type { Moderator } from '@/lib/types';

export const dynamic = 'force-dynamic';

const schema = z.object({
  challengeToken: z.string().trim().min(20).max(2000),
  code: z.string().trim().min(6).max(32),
});

interface MfaData {
  token?: unknown;
  moderator?: Partial<Moderator>;
  session?: { absoluteExpiresAt?: string };
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isSameOrigin(request)) return forbiddenOrigin();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, code: 'INVALID_BODY', message: 'Send a JSON body.' },
      { status: 400 }
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, code: 'INVALID_BODY', message: 'Enter the authenticator code.' },
      { status: 400 }
    );
  }

  try {
    const result = await backendRequest('/auth/mfa', {
      method: 'POST',
      body: parsed.data,
      userAgent: request.headers.get('user-agent'),
    });
    const data = result.data as MfaData | undefined;
    if (
      !data ||
      typeof data.token !== 'string' ||
      !data.moderator ||
      typeof data.moderator.id !== 'string' ||
      typeof data.moderator.email !== 'string' ||
      typeof data.moderator.name !== 'string'
    ) {
      return NextResponse.json(
        { success: false, code: 'INVALID_ADMIN_RESPONSE', message: 'The sign-in response was incomplete.' },
        { status: 502 }
      );
    }

    const session = createSession(
      data.token,
      {
        id: data.moderator.id,
        email: data.moderator.email,
        name: data.moderator.name,
      },
      data.session?.absoluteExpiresAt
    );
    const response = NextResponse.json(
      { success: true, data: { moderator: session.moderator } },
      { headers: { 'Cache-Control': 'no-store' } }
    );
    response.cookies.set(
      SESSION_COOKIE,
      sealSession(session),
      sessionCookieOptions(session.exp - Math.floor(Date.now() / 1000))
    );
    return response;
  } catch (error) {
    return apiErrorResponse(error);
  }
}
