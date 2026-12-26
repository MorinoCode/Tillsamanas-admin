import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminSession } from '@/lib/types';

const { readSessionMock, backendRequestMock } = vi.hoisted(() => ({
  readSessionMock: vi.fn(),
  backendRequestMock: vi.fn(),
}));

vi.mock('@/lib/session', () => ({
  readSession: readSessionMock,
  SESSION_COOKIE: 'tills_admin_session',
}));
vi.mock('@/lib/backend', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/backend')>();
  return { ...actual, backendRequest: backendRequestMock };
});

import { AdminApiError } from '@/lib/backend';
import { POST } from '@/app/api/session/logout/route';

const session: AdminSession = {
  token: 'moderator-token',
  exp: Math.floor(Date.now() / 1000) + 600,
  moderator: { id: 'mod-1', name: 'Mona Moderator', email: 'mona@example.test' },
};

function request(headers: Record<string, string> = {}): Request {
  return new Request('http://admin.test/api/session/logout', {
    method: 'POST',
    headers: {
      host: 'admin.test',
      origin: 'http://admin.test',
      'user-agent': 'Moderator Browser',
      ...headers,
    },
  });
}

function clearsCookie(response: Response): boolean {
  return (response.headers.get('set-cookie') ?? '').includes('tills_admin_session=;');
}

beforeEach(() => {
  readSessionMock.mockReset();
  backendRequestMock.mockReset();
  readSessionMock.mockResolvedValue(session);
});

describe('admin sign-out route', () => {
  it('rejects a foreign origin before reading the session', async () => {
    const res = await POST(request({ origin: 'https://evil.example.test' }));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: 'CSRF_REJECTED' });
    expect(readSessionMock).not.toHaveBeenCalled();
    expect(backendRequestMock).not.toHaveBeenCalled();
  });

  it('clears the cookie only after the backend confirms revocation', async () => {
    backendRequestMock.mockResolvedValueOnce({ success: true });
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(clearsCookie(res)).toBe(true);
    expect(backendRequestMock).toHaveBeenCalledWith('/auth/logout', {
      method: 'POST',
      token: 'moderator-token',
      userAgent: 'Moderator Browser',
    });
  });

  it('treats a backend 401 as an already-ended session', async () => {
    backendRequestMock.mockRejectedValueOnce(
      new AdminApiError(401, 'SESSION_EXPIRED', 'Sign in again.')
    );
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(clearsCookie(res)).toBe(true);
  });

  it('clears the cookie and returns 200 when there is no session', async () => {
    readSessionMock.mockResolvedValueOnce(null);
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(clearsCookie(res)).toBe(true);
    expect(backendRequestMock).not.toHaveBeenCalled();
  });

  it('keeps the cookie and reports the backend failure when revocation fails', async () => {
    backendRequestMock.mockRejectedValueOnce(
      new AdminApiError(503, 'ADMIN_API_ERROR', 'The admin API is unavailable.')
    );
    const res = await POST(request());
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({
      success: false,
      code: 'ADMIN_API_ERROR',
      message: 'The admin API is unavailable.',
    });
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('returns a generic 500 without clearing the cookie for an unexpected failure', async () => {
    backendRequestMock.mockRejectedValueOnce(new Error('unexpected'));
    const res = await POST(request());
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ code: 'ADMIN_INTERNAL_ERROR' });
    expect(res.headers.get('set-cookie')).toBeNull();
  });
});
