import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AdminApiError, backendRequest } from '@/lib/backend';
import {
  apiErrorResponse,
  expiredResponse,
  forbiddenOrigin,
  isSameOrigin,
  readBoundedJson,
} from '@/lib/http';
import { readSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

const schema = z.object({
  password: z.string().min(1).max(200),
});

export async function POST(request: Request): Promise<NextResponse> {
  if (!isSameOrigin(request)) return forbiddenOrigin();
  const session = await readSession();
  if (!session) {
    return expiredResponse();
  }

  const read = await readBoundedJson(request);
  if (!read.ok) return read.response;
  const parsed = schema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, code: 'INVALID_BODY', message: 'Enter your password.' },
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
    if (
      error instanceof AdminApiError &&
      error.status === 401 &&
      (error.code === 'SESSION_REVOKED' || error.code === 'SESSION_EXPIRED')
    ) {
      return expiredResponse();
    }
    return apiErrorResponse(error);
  }
}
