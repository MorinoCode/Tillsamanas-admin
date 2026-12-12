import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiError } from '@/lib/backend';
import type { AdminSession } from '@/lib/types';

const { redirectMock, readSessionMock, backendRequestMock } = vi.hoisted(() => ({
  redirectMock: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
  readSessionMock: vi.fn(),
  backendRequestMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: redirectMock }));
vi.mock('@/lib/session', () => ({ readSession: readSessionMock }));
vi.mock('@/lib/backend', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/backend')>();
  return { ...actual, backendRequest: backendRequestMock };
});

import { requireModerator, requireSession } from '@/lib/server-auth';

const session: AdminSession = {
  token: 'moderator-token',
  exp: Math.floor(Date.now() / 1000) + 600,
  moderator: { id: 'mod-1', name: 'Mona Moderator', email: 'mona@example.test' },
};

describe('moderator access guard', () => {
  beforeEach(() => {
    redirectMock.mockClear();
    readSessionMock.mockReset();
    backendRequestMock.mockReset();
    readSessionMock.mockResolvedValue(session);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('returns the cookie session', async () => {
    await expect(requireSession()).resolves.toEqual(session);
  });

  it('redirects to sign-in without a session cookie', async () => {
    readSessionMock.mockResolvedValueOnce(null);
    await expect(requireModerator()).rejects.toThrow('redirect:/login');
    expect(backendRequestMock).not.toHaveBeenCalled();
  });

  it('redirects to sign-in when the backend rejects the token', async () => {
    backendRequestMock.mockRejectedValueOnce(
      new AdminApiError(401, 'SESSION_EXPIRED', 'Sign in again.')
    );
    await expect(requireModerator()).rejects.toThrow('redirect:/login?expired=1');
  });

  it('redirects when the account has no moderator role', async () => {
    backendRequestMock.mockRejectedValueOnce(
      new AdminApiError(403, 'FORBIDDEN', 'A moderator token is required.')
    );
    await expect(requireModerator()).rejects.toThrow('redirect:/login?denied=1');
  });

  it('fails closed when /me has no usable identity', async () => {
    backendRequestMock.mockResolvedValueOnce({ success: true, data: { id: 'mod-1' } });
    await expect(requireModerator()).rejects.toThrow('redirect:/login?denied=1');
  });

  it('uses the backend identity, not a role hardcoded in the browser', async () => {
    backendRequestMock.mockResolvedValueOnce({
      success: true,
      data: {
        id: 'mod-9',
        name: 'Live Moderator',
        email: 'live@example.test',
        session: { id: 's1' },
      },
    });

    await expect(requireModerator()).resolves.toEqual({
      session,
      moderator: { id: 'mod-9', name: 'Live Moderator', email: 'live@example.test' },
    });
    expect(backendRequestMock).toHaveBeenCalledWith('/me', { token: session.token });
  });

  it('does not turn an API outage into a role decision', async () => {
    backendRequestMock.mockRejectedValueOnce(
      new AdminApiError(502, 'ADMIN_API_UNAVAILABLE', 'The admin API could not be reached.')
    );
    await expect(requireModerator()).rejects.toMatchObject({
      code: 'ADMIN_API_UNAVAILABLE',
    });
    expect(redirectMock).not.toHaveBeenCalled();
  });
});
