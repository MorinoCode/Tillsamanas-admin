import { NextResponse } from 'next/server';
import { z } from 'zod';
import { backendRequest } from '@/lib/backend';
import { apiErrorResponse, forbiddenOrigin, isSameOrigin, readBoundedJson } from '@/lib/http';
import { createSession, sealSession, sessionCookieOptions, SESSION_COOKIE } from '@/lib/session';
import type { Moderator } from '@/lib/types';

export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(200),
});

interface LoginResponseData {
  token?: unknown;
  moderator?: Partial<Moderator>;
  session?: { absoluteExpiresAt?: string };
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isSameOrigin(request)) return forbiddenOrigin();
  const read = await readBoundedJson(request);
  if (!read.ok) return read.response;
  const parsed = schema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, code: 'INVALID_BODY', message: 'Enter a valid email and password.' },
      { status: 400 }
    );
  }

  try {
    const result = await backendRequest('/auth/login', {
      method: 'POST',
      body: parsed.data,
      userAgent: request.headers.get('user-agent'),
    });
    const data = result.data as LoginResponseData | undefined;
    if (
      !data ||
      typeof data.token !== 'string' ||
      !data.moderator ||
      typeof data.moderator.id !== 'string' ||
      typeof data.moderator.email !== 'string' ||
      typeof data.moderator.name !== 'string'
    ) {
      return NextResponse.json(
        {
          success: false,
          code: 'INVALID_ADMIN_RESPONSE',
          message: 'The sign-in response was incomplete.',
        },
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
