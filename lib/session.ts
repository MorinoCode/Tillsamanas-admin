import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import type { AdminSession, Moderator } from './types';

export const SESSION_COOKIE = 'tills_admin_session';
const VERSION = 'v1';
const AAD = Buffer.from('tillsamanas-admin-session-v1');
const DEV_SECRET = 'dev-only-admin-session-secret-change-me';

function isPlaceholderSecret(value: string): boolean {
  const lower = value.trim().toLowerCase();
  return (
    lower.startsWith('dev-only-') ||
    lower.includes('change-me') ||
    lower.includes('replace-with')
  );
}

function sessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET || '';
  if (secret.length >= 32) {
    if (process.env.NODE_ENV === 'production' && isPlaceholderSecret(secret)) {
      throw new Error('ADMIN_SESSION_SECRET must not use a placeholder value in production');
    }
    return secret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('ADMIN_SESSION_SECRET must be at least 32 characters in production');
  }
  return DEV_SECRET;
}

function key(): Buffer {
  return createHash('sha256').update(sessionSecret()).digest();
}

function tokenExpiry(token: string): number {
  const payload = token.split('.')[1];
  if (!payload) throw new Error('Moderator token has no payload');
  const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
    exp?: unknown;
  };
  if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp)) {
    throw new Error('Moderator token has no expiry');
  }
  return parsed.exp;
}

export function createSession(
  token: string,
  moderator: Moderator,
  absoluteExpiresAt?: string
): AdminSession {
  const tokenExp = tokenExpiry(token);
  const absoluteExp = absoluteExpiresAt
    ? Math.floor(new Date(absoluteExpiresAt).getTime() / 1000)
    : tokenExp;
  if (!Number.isFinite(absoluteExp)) throw new Error('Invalid session expiry');
  return {
    token,
    moderator,
    exp: Math.min(tokenExp, absoluteExp),
  };
}

export function sealSession(session: AdminSession): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  cipher.setAAD(AAD);
  const plaintext = Buffer.from(JSON.stringify(session), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString('base64url'), tag.toString('base64url'), ciphertext.toString('base64url')].join(
    '.'
  );
}

export function unsealSession(value: string): AdminSession | null {
  try {
    const [version, ivPart, tagPart, cipherPart] = value.split('.');
    if (version !== VERSION || !ivPart || !tagPart || !cipherPart) return null;
    const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(ivPart, 'base64url'));
    decipher.setAAD(AAD);
    decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(cipherPart, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
    const session = JSON.parse(plaintext) as Partial<AdminSession>;
    if (
      typeof session.token !== 'string' ||
      typeof session.exp !== 'number' ||
      !session.moderator ||
      typeof session.moderator.id !== 'string' ||
      typeof session.moderator.email !== 'string' ||
      typeof session.moderator.name !== 'string'
    ) {
      return null;
    }
    if (session.exp * 1000 <= Date.now()) return null;
    return session as AdminSession;
  } catch {
    return null;
  }
}

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge: Math.max(1, maxAge),
  };
}

export function clearSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge: 0,
  };
}


export async function readSession(): Promise<AdminSession | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  return raw ? unsealSession(raw) : null;
}
