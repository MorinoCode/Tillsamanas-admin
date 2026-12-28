export class AdminApiError extends Error {
  public constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'AdminApiError';
  }
}

function baseUrl(): string {
  const value = (process.env.ADMIN_API_URL || 'http://127.0.0.1:4000/api/v1/moderation').replace(
    /\/$/,
    ''
  );
  if (!/^https?:\/\//.test(value)) throw new Error('ADMIN_API_URL must be an http(s) URL');
  if (
    process.env.NODE_ENV === 'production' &&
    value.startsWith('http://') &&
    !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(value)
  ) {
    throw new Error('ADMIN_API_URL must use HTTPS in production');
  }
  return value;
}

interface ApiEnvelope {
  success?: boolean;
  message?: string;
  code?: string;
  data?: unknown;
  [key: string]: unknown;
}

export async function backendRequest(
  path: string,
  options: {
    token?: string;
    method?: 'GET' | 'POST';
    /** Sent as JSON, except raw bytes, which go out unchanged for the API to inspect. */
    body?: unknown;
    userAgent?: string | null;
    timeoutMs?: number;
  } = {}
): Promise<ApiEnvelope> {
  if (!path.startsWith('/')) throw new Error('Moderation path must start with /');
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const raw = options.body instanceof Uint8Array ? options.body : null;
  if (options.body !== undefined) {
    headers['Content-Type'] = raw ? 'application/octet-stream' : 'application/json';
  }
  if (options.userAgent) headers['User-Agent'] = options.userAgent;

  const endpoint = `${baseUrl()}${path}`;
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: options.method || 'GET',
      headers,
      body: raw ? (raw as BodyInit) : options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: 'no-store',
      signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
    });
  } catch {
    throw new AdminApiError(502, 'ADMIN_API_UNAVAILABLE', 'The admin API could not be reached.');
  }

  const text = await response.text();
  let json: ApiEnvelope = {};
  if (text) {
    try {
      json = JSON.parse(text) as ApiEnvelope;
    } catch {
      throw new AdminApiError(502, 'INVALID_ADMIN_RESPONSE', 'The admin API returned invalid JSON.');
    }
  }

  if (!response.ok || json.success === false) {
    const code =
      typeof json.code === 'string'
        ? json.code
        : response.status === 401
          ? 'SESSION_EXPIRED'
          : response.status === 403
            ? 'FORBIDDEN'
            : response.status === 429
              ? 'RATE_LIMITED'
              : response.status >= 500
                ? 'ADMIN_API_ERROR'
                : 'REQUEST_FAILED';
    const message =
      typeof json.message === 'string' && json.message
        ? json.message
        : `The admin API refused the request (${response.status}).`;
    throw new AdminApiError(response.status, code, message);
  }
  return json;
}
