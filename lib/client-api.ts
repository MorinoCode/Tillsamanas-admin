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
  let response: Response;
  try {
    response = await fetch(`/api/moderation/${path}`, {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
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

export function actionErrorMessage(error: unknown): string {
  if (!(error instanceof ClientApiError)) {
    return 'The action failed. Try again.';
  }
  if (error.code === 'SESSION_EXPIRED' || error.status === 401) {
    return 'Your session expired. Sign in again.';
  }
  if (error.code === 'REAUTH_REQUIRED') {
    return 'Confirm your password and authenticator code to continue.';
  }
  if (error.status === 403) return 'This request was blocked. Reload the page and try again.';
  if (error.status === 429) return 'Too many attempts. Wait a minute and try again.';
  if (error.status === 404) return 'This record no longer exists.';
  if (error.status === 409) return error.message;
  if (error.status >= 500) return 'The admin API is unavailable. Try again.';
  return error.message;
}
