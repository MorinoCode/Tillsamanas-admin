import { redirect } from 'next/navigation';
import { AdminApiError, backendRequest } from './backend';
import { readSession } from './session';
import type { AdminSession, Moderator } from './types';

export interface ModeratorAccess {
  session: AdminSession;
  moderator: Moderator;
}

/**
 * The cookie proves only that this browser once completed sign-in. It is not
 * the role check: `/me` is the backend authority for the internal moderator
 * principal. A member token never reaches this API, and a deactivated
 * moderator is rejected on the next page request.
 */
function isModerator(value: unknown): value is Moderator {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === 'string' &&
    row.id.length > 0 &&
    typeof row.email === 'string' &&
    row.email.length > 0 &&
    typeof row.name === 'string' &&
    row.name.length > 0
  );
}

export async function requireSession(): Promise<AdminSession> {
  const session = await readSession();
  if (!session) redirect('/login');
  return session;
}

export async function requireModerator(): Promise<ModeratorAccess> {
  const session = await requireSession();

  let result;
  try {
    result = await backendRequest('/me', { token: session.token });
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 401) {
      redirect('/login?expired=1');
    }
    if (
      error instanceof AdminApiError &&
      (error.status === 403 || error.code === 'FORBIDDEN')
    ) {
      redirect('/login?denied=1');
    }
    throw error;
  }

  if (!isModerator(result.data)) {
    redirect('/login?denied=1');
  }

  return {
    session,
    moderator: {
      id: result.data.id,
      name: result.data.name,
      email: result.data.email,
    },
  };
}
