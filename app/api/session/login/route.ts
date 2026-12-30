import { NextResponse } from 'next/server';
import { z } from 'zod';
import { backendRequest } from '@/lib/backend';
import { apiErrorResponse, forbiddenOrigin, isSameOrigin, readBoundedJson } from '@/lib/http';
import { createSession, sealSession, sessionCookieOptions, SESSION_COOKIE } from '@/lib/session';
import type { Moderator } from '@/lib/types';

export const dynamic = 'force-dynamic';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_PER_IP = 20;
const loginWindows = new Map<string, { startedAt: number; count: number }>();

function clientIpOf(request: Request): string {
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'unknown';
}

function allowAdminLoginAttempt(ip: string, now = Date.now()): boolean {
  if (process.env.NODE_ENV === 'test' && process.env.ADMIN_LOGIN_RATE_LIMIT_TEST !== '1') {
    return true;
  }
  if (loginWindows.size > 1000) loginWindows.clear();
  const entry = loginWindows.get(ip);
  if (!entry || now - entry.startedAt >= LOGIN_WINDOW_MS) {
    loginWindows.set(ip, { startedAt: now, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= LOGIN_MAX_PER_IP;
}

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
  if (!allowAdminLoginAttempt(clientIpOf(request))) {
    return NextResponse.json(
      {
        success: false,
        code: 'RATE_LIMITED',
        message: 'Too many sign-in attempts. Please wait before trying again.',
      },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }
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
