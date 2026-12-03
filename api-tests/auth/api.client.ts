import type { APIRequestContext, APIResponse } from '@playwright/test';

const requestOptions = {
  timeout: 10_000,
  // Redirects are not followed, so credentials and tokens are never forwarded.
  maxRedirects: 0,
};

export type ApiResult = {
  status: number;
  // Undefined when the response body is not readable JSON.
  body: unknown;
  // Monotonic timestamp (performance.now) taken when the response arrived.
  receivedAt: number;
};

export type Session = {
  token: string;
  expiresIn: number;
};

// Playwright and Node debug logging can print headers and request data.
export function assertSafeEnvironment(): void {
  const { DEBUG, PWDEBUG, NODE_DEBUG } = process.env;
  const unsafe =
    /pw|\*/i.test(DEBUG ?? '') || (!!PWDEBUG && PWDEBUG !== '0') || !!NODE_DEBUG;
  if (unsafe) {
    throw new Error('Unsafe debug logging: unset DEBUG, PWDEBUG and NODE_DEBUG for API tests.');
  }
}

export function postLogin(
  context: APIRequestContext,
  email: string,
  password: string,
): Promise<ApiResult> {
  return send('POST /users/login', () =>
    context.post('/users/login', { ...requestOptions, data: { email, password } }),
  );
}

export function getMe(context: APIRequestContext, token?: string): Promise<ApiResult> {
  return send('GET /users/me', () =>
    context.get('/users/me', { ...requestOptions, headers: authorization(token) }),
  );
}

export function getLogout(context: APIRequestContext, token: string): Promise<ApiResult> {
  return send('GET /users/logout', () =>
    context.get('/users/logout', { ...requestOptions, headers: authorization(token) }),
  );
}

export function readField(body: unknown, name: string): unknown {
  return isRecord(body) ? body[name] : undefined;
}

export function readToken(body: unknown): string | undefined {
  const token = readField(body, 'access_token');
  return typeof token === 'string' && token.length > 0 ? token : undefined;
}

export function isFinitePositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

// A body that is not an object fails, so absence checks cannot pass vacuously.
export function isObjectWithoutKeys(body: unknown, keys: string[]): boolean {
  return isRecord(body) && !containsAnyKey(body, keys);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function containsAnyKey(value: unknown, keys: string[]): boolean {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  return Object.entries(value).some(
    ([key, nested]) => keys.includes(key) || containsAnyKey(nested, keys),
  );
}

function authorization(token?: string): Record<string, string> {
  return token === undefined ? {} : { Authorization: `Bearer ${token}` };
}

async function send(label: string, call: () => Promise<APIResponse>): Promise<ApiResult> {
  let response: APIResponse;
  try {
    response = await call();
  } catch {
    // The original error is dropped on purpose (no `cause`): its call log can
    // include the authorization header and request data.
    throw new Error(`${label}: request failed (details suppressed)`);
  }
  const receivedAt = performance.now();

  try {
    // Parse errors are dropped because they can quote the response body.
    const body: unknown = await response.json().catch(() => undefined);
    return { status: response.status(), body, receivedAt };
  } finally {
    // A disposal failure must not replace the result or an earlier error.
    await response.dispose().catch(() => undefined);
  }
}
