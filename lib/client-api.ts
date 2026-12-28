export class ClientApiError extends Error {
  public constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'ClientApiError';
  }
}

interface Envelope {
  success?: boolean;
  message?: string;
  code?: string;
  [key: string]: unknown;
}

export async function adminClientRequest<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown } = {}
): Promise<T> {
  const file = options.body instanceof Blob ? options.body : null;
  let response: Response;
  try {
    response = await fetch(`/api/moderation/${path}`, {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(options.body === undefined
          ? {}
          : { 'Content-Type': file ? 'application/octet-stream' : 'application/json' }),
      },
      body: file ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
    });
  } catch {
    throw new ClientApiError(0, 'NETWORK', 'The admin panel could not reach the server.');
  }

  let json: Envelope = {};
  try {
    json = (await response.json()) as Envelope;
  } catch {
    throw new ClientApiError(502, 'INVALID_RESPONSE', 'The server returned an invalid response.');
  }
  if (!response.ok || json.success === false) {
    throw new ClientApiError(
      response.status,
      json.code || 'REQUEST_FAILED',
      json.message || 'The request failed.'
    );
  }
  return json as T;
}

export function isReauthRequired(error: unknown): boolean {
  return error instanceof ClientApiError && error.code === 'REAUTH_REQUIRED';
}

export type ErrorMessageKey =
  | 'actionFailed'
  | 'sessionExpired'
  | 'reauthRequired'
  | 'blocked'
  | 'tooManyAttempts'
  | 'notFoundRecord'
  | 'apiUnavailable'
  | 'network'
  | 'invalidResponse'
  | 'invalidInput'
  | 'conflict'
  | 'cancelled';

export type ErrorTranslator = (key: ErrorMessageKey) => string;

interface CodedError {
  status: number;
  code: string;
  message: string;
}

function isCodedError(error: unknown): error is CodedError {
  if (!error || typeof error !== 'object') return false;
  const row = error as Record<string, unknown>;
  return (
    typeof row.status === 'number' &&
    typeof row.code === 'string' &&
    typeof row.message === 'string'
  );
}

/**
 * Maps a client or server API error to a localized message. The translator is
 * the `errors` namespace of the active catalog. Every returned string comes
 * from the catalog so server-originated English text never leaks into the
 * Persian panel; conflicts and validation refusals get fixed, actionable copy.
 */
export function errorMessage(error: unknown, t: ErrorTranslator): string {
  if (!isCodedError(error)) return t('actionFailed');
  if (error.code === 'SESSION_EXPIRED' || error.status === 401) return t('sessionExpired');
  if (error.code === 'REAUTH_REQUIRED') return t('reauthRequired');
  if (error.code === 'NETWORK') return t('network');
  if (error.code === 'INVALID_RESPONSE') return t('invalidResponse');
  if (error.code === 'REAUTH_CANCELLED') return t('cancelled');
  if (error.status === 400) return t('invalidInput');
  if (error.status === 403) return t('blocked');
  if (error.status === 404) return t('notFoundRecord');
  if (error.status === 409) return t('conflict');
  if (error.status === 429) return t('tooManyAttempts');
  if (error.status >= 500) return t('apiUnavailable');
  return t('actionFailed');
}
