import { NextResponse } from 'next/server';
import { z } from 'zod';
import { backendRequest } from '@/lib/backend';
import { apiErrorResponse, forbiddenOrigin, isSameOrigin } from '@/lib/http';
import { readSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

const schema = z.object({
  password: z.string().min(1).max(200),
  code: z.string().trim().min(6).max(32),
});

export async function POST(request: Request): Promise<NextResponse> {
  if (!isSameOrigin(request)) return forbiddenOrigin();
  const session = await readSession();
  if (!session) {
    return NextResponse.json(
      { success: false, code: 'SESSION_EXPIRED', message: 'Sign in again.' },
      { status: 401 }
    );
  }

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
      { success: false, code: 'INVALID_BODY', message: 'Enter your password and authenticator code.' },
      { status: 400 }
    );
  }

  try {
    const result = await backendRequest('/auth/reauth', {
      method: 'POST',
      token: session.token,
      body: parsed.data,
      userAgent: request.headers.get('user-agent'),
    });
    return NextResponse.json(
      { success: true, data: result.data },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
