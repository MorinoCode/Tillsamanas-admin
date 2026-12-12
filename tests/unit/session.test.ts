import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const jarGet = vi.fn();
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: jarGet }),
}));

import {
  createSession,
  readSession,
  sealSession,
  sessionCookieOptions,
  SESSION_COOKIE,
  unsealSession,
} from '@/lib/session';
import type { AdminSession } from '@/lib/types';

function token(exp: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ exp, sub: 'm1' })).toString('base64url');
  return `${header}.${payload}.signature`;
}

const moderator = { id: 'm1', name: 'Mona', email: 'mona@example.test' };

describe('admin session', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('ADMIN_SESSION_SECRET', 'a'.repeat(40));
    jarGet.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('seals and unseals a session', () => {
    const session = createSession(token(Math.floor(Date.now() / 1000) + 600), moderator);
    const restored = unsealSession(sealSession(session));
    expect(restored).toEqual(session);
  });

  it('uses the earlier of token and absolute expiry', () => {
    const now = Math.floor(Date.now() / 1000);
    expect(createSession(token(now + 600), moderator).exp).toBe(now + 600);
    expect(
      createSession(token(now + 600), moderator, new Date((now + 120) * 1000).toISOString()).exp
    ).toBe(now + 120);
  });

  it('rejects a token without a payload or expiry', () => {
    expect(() => createSession('header-only', moderator)).toThrow('payload');
    expect(() =>
      createSession(
        `x.${Buffer.from(JSON.stringify({})).toString('base64url')}.y`,
        moderator
      )
    ).toThrow('expiry');
  });

  it('rejects an invalid absolute expiry', () => {
    expect(() =>
      createSession(token(Math.floor(Date.now() / 1000) + 600), moderator, 'not-a-date')
    ).toThrow('Invalid session expiry');
  });

  it('rejects tampered, malformed and expired values', () => {
    const session = createSession(token(Math.floor(Date.now() / 1000) + 600), moderator);
    const sealed = sealSession(session);
    const parts = sealed.split('.');
    parts[3] = `${parts[3][0] === 'A' ? 'B' : 'A'}${parts[3].slice(1)}`;
    expect(unsealSession(parts.join('.'))).toBeNull();
    expect(unsealSession('v1.a.b.c')).toBeNull();
    expect(unsealSession('other.a.b.c')).toBeNull();
    expect(unsealSession('v1...')).toBeNull();
    expect(unsealSession('')).toBeNull();

    const expired = sealSession({ ...session, exp: Math.floor(Date.now() / 1000) - 1 });
    expect(unsealSession(expired)).toBeNull();
  });

  it('rejects a sealed object with missing identity fields', () => {
    const session = createSession(token(Math.floor(Date.now() / 1000) + 600), moderator);
    const invalid = sealSession({ ...session, moderator: { id: 'm1' } as AdminSession['moderator'] });
    expect(unsealSession(invalid)).toBeNull();
    const noToken = sealSession({ ...session, token: 4 as unknown as string });
    expect(unsealSession(noToken)).toBeNull();
    const noExp = sealSession({ ...session, exp: 'soon' as unknown as number });
    expect(unsealSession(noExp)).toBeNull();
    const noModerator = sealSession({ ...session, moderator: null as unknown as AdminSession['moderator'] });
    expect(unsealSession(noModerator)).toBeNull();
    const noEmail = sealSession({
      ...session,
      moderator: { id: 'm1', name: 'Mona' } as AdminSession['moderator'],
    });
    expect(unsealSession(noEmail)).toBeNull();
    const noName = sealSession({
      ...session,
      moderator: { id: 'm1', email: 'mona@example.test' } as AdminSession['moderator'],
    });
    expect(unsealSession(noName)).toBeNull();
  });

  it('uses the development secret when none is configured', () => {
    vi.stubEnv('ADMIN_SESSION_SECRET', '');
    const session = createSession(token(Math.floor(Date.now() / 1000) + 600), moderator);
    expect(unsealSession(sealSession(session))).toEqual(session);
  });

  it('reads the cookie through the Next request jar', async () => {
    const session = createSession(token(Math.floor(Date.now() / 1000) + 600), moderator);
    jarGet.mockReturnValueOnce({ value: sealSession(session) });
    await expect(readSession()).resolves.toEqual(session);
    expect(jarGet).toHaveBeenCalledWith(SESSION_COOKIE);

    jarGet.mockReturnValueOnce(undefined);
    await expect(readSession()).resolves.toBeNull();
    jarGet.mockReturnValueOnce({ value: 'broken' });
    await expect(readSession()).resolves.toBeNull();
  });

  it('uses secure cookies in production and enforces the secret length', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ADMIN_SESSION_SECRET', 'short');
    expect(sessionCookieOptions(60).secure).toBe(true);
    expect(() => sealSession({ token: token(1), moderator, exp: 1 })).toThrow(
      'ADMIN_SESSION_SECRET'
    );
    vi.stubEnv('ADMIN_SESSION_SECRET', 'b'.repeat(40));
    expect(sessionCookieOptions(0).maxAge).toBe(1);
  });
});
