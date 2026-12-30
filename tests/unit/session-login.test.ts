import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { backendRequestMock } = vi.hoisted(() => ({
  backendRequestMock: vi.fn(),
}));

vi.mock('@/lib/backend', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/backend')>();
  return { ...actual, backendRequest: backendRequestMock };
});

import { POST } from '@/app/api/session/login/route';

function loginRequest(
  body: Record<string, unknown>,
  headers: Record<string, string> = {}
): Request {
  return new Request('http://admin.test/api/session/login', {
    method: 'POST',
    headers: {
      host: 'admin.test',
      origin: 'http://admin.test',
      'content-type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe('admin sign-in route rate limiting', () => {
  beforeEach(() => {
    backendRequestMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejects excessive login attempts from the same IP with 429', async () => {
    vi.stubEnv('ADMIN_LOGIN_RATE_LIMIT_TEST', '1');
    const ip = '198.51.100.42';

    for (let i = 0; i < 20; i += 1) {
      const res = await POST(
        loginRequest({ email: 'not-an-email', password: '' }, { 'x-real-ip': ip })
      );
      expect(res.status).toBe(400);
    }

    const blocked = await POST(
      loginRequest({ email: 'mod@example.test', password: 'secret' }, { 'x-real-ip': ip })
    );
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toMatchObject({ success: false, code: 'RATE_LIMITED' });
    expect(backendRequestMock).not.toHaveBeenCalled();

    // A different client IP via x-forwarded-for is unaffected.
    const otherIp = await POST(
      loginRequest(
        { email: 'not-an-email', password: '' },
        { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }
      )
    );
    expect(otherIp.status).toBe(400);
  });
});
