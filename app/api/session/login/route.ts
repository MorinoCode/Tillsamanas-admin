import { NextResponse } from 'next/server';
import { z } from 'zod';
import { backendRequest } from '@/lib/backend';
import { apiErrorResponse, forbiddenOrigin, isSameOrigin } from '@/lib/http';

export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(200),
});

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
    return NextResponse.json(
      { success: true, data: result.data },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
