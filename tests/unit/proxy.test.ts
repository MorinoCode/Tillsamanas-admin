import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiError } from '@/lib/backend';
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

import { GET, POST } from '@/app/api/moderation/[...path]/route';

const session: AdminSession = {
  token: 'moderator-token',
  exp: Math.floor(Date.now() / 1000) + 600,
  moderator: { id: 'mod-1', name: 'Mona Moderator', email: 'mona@example.test' },
};

function context(path: string[]) {
  return { params: Promise.resolve({ path }) };
}

function request(path: string, method = 'GET'): Request {
  return new Request(`http://admin.test/api/moderation/${path}`, {
    method,
    headers: { host: 'admin.test', ...(method === 'POST' ? { 'content-type': 'application/json' } : {}) },
    body: method === 'POST' ? '{}' : undefined,
  });
}

describe('moderation BFF guards', () => {
  beforeEach(() => {
    readSessionMock.mockReset();
    backendRequestMock.mockReset();
    readSessionMock.mockResolvedValue(session);
  });

  it('refuses a request without a session before calling the backend', async () => {
    readSessionMock.mockResolvedValueOnce(null);

    const response = await GET(request('me'), context(['me']));

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: 'SESSION_EXPIRED' });
    expect(backendRequestMock).not.toHaveBeenCalled();
  });

  it('only forwards a route the panel uses', async () => {
    const response = await GET(request('users/u1'), context(['users', 'u1']));

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: 'NOT_FOUND' });
    expect(backendRequestMock).not.toHaveBeenCalled();
  });

  it('returns the backend role refusal and no data', async () => {
    backendRequestMock.mockRejectedValueOnce(
      new AdminApiError(403, 'FORBIDDEN', 'A moderator token is required.')
    );

    const response = await GET(request('me'), context(['me']));
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body).toEqual({
      success: false,
      code: 'FORBIDDEN',
      message: 'A moderator token is required.',
    });
  });

  it('forwards an allowed request with the server-held token', async () => {
    backendRequestMock.mockResolvedValueOnce({ success: true, data: [] });

    const response = await GET(request('reports'), context(['reports']));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, data: [] });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(backendRequestMock).toHaveBeenCalledWith('/reports', {
      method: 'GET',
      token: session.token,
      body: undefined,
      userAgent: null,
    });
  });

  it('forwards an allowed member search query', async () => {
    backendRequestMock.mockResolvedValueOnce({
      success: true,
      count: 0,
      hasMore: false,
      nextCursor: null,
      data: [],
    });

    const response = await GET(
      request('users?q=Nima&limit=10'),
      context(['users'])
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true, count: 0 });
    expect(backendRequestMock).toHaveBeenCalledWith('/users?q=Nima&limit=10', {
      method: 'GET',
      token: session.token,
      body: undefined,
      userAgent: null,
    });
  });

  it('rejects a cross-site mutation before the session check', async () => {
    const response = await POST(request('reports/r1/read', 'POST'), context(['reports', 'r1', 'read']));

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'CSRF_REJECTED' });
    expect(readSessionMock).not.toHaveBeenCalled();
    expect(backendRequestMock).not.toHaveBeenCalled();
  });
});
