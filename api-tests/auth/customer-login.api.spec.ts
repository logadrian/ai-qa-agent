import {
  fictitiousPassword,
  malformedEmail,
  unknownEmail,
  validAccount,
} from '../../tests/auth/login.data';
import {
  isFinitePositiveNumber,
  isObjectWithoutKeys,
  readField,
  readToken,
  type ApiResult,
  type Session,
} from './api.client';
import { apiMessages, customerDataFields } from './api.data';
import { expect, test } from './api.fixtures';

// Sensitive values are reduced to booleans before asserting, with fixed
// messages, so that failure output cannot show tokens, emails or bodies.
// Numeric status codes are safe to compare directly.

test('API-01: Valid login returns a bearer token', async ({ api }) => {
  const result = await api.login(validAccount.email, validAccount.password);

  requireToken('API-01', result);

  const tokenType = readField(result.body, 'token_type');
  expect(
    typeof tokenType === 'string' && tokenType.toLowerCase() === 'bearer',
    'API-01: token_type is "bearer" (case-insensitive)',
  ).toBe(true);
  expect(
    isFinitePositiveNumber(readField(result.body, 'expires_in')),
    'API-01: expires_in is a number greater than 0',
  ).toBe(true);
});

test('API-02: Authenticated customer reads own account', async ({ api }) => {
  const token = requireToken('API-02', await api.login(validAccount.email, validAccount.password));

  expectOwnAccount('API-02', await api.getMe(token));
});

test('API-03: Token is rejected after logout', async ({ api }) => {
  const startedAt = performance.now();
  const loginResult = await api.login(validAccount.email, validAccount.password);
  const session = requireSession('API-03', loginResult);

  expectOwnAccount('API-03', await api.getMe(session.token));

  const logoutResult = await api.logout(session.token);
  expect(logoutResult.status, 'API-03: logout status').toBe(200);

  const reuseResult = await api.getMe(session.token);
  expectUnauthorizedAccount('API-03', reuseResult);

  // expires_in is treated as seconds. This is an assumption based on
  // observation, not a documented guarantee.
  const elapsedSeconds = (reuseResult.receivedAt - startedAt) / 1000;
  expect(
    elapsedSeconds < session.expiresIn,
    'API-03: elapsed time is below the token lifetime, so expiry does not explain the 401',
  ).toBe(true);
});

test('API-05: Account access without a token is rejected', async ({ api }) => {
  expectUnauthorizedAccount('API-05', await api.getMe());
});

// Never combine the valid account's email with a wrong or empty password.
const rejectedLogins = [
  {
    id: 'API-04',
    title: 'Unknown email is rejected',
    email: unknownEmail,
    password: fictitiousPassword,
    error: apiMessages.unauthorized,
  },
  {
    id: 'API-06',
    title: 'Both mandatory fields empty',
    email: '',
    password: '',
    error: apiMessages.invalidLoginRequest,
  },
  {
    id: 'API-07',
    title: 'Malformed email is rejected (partial AC4 coverage)',
    email: malformedEmail,
    password: fictitiousPassword,
    error: apiMessages.unauthorized,
  },
  {
    id: 'API-08',
    title: 'Empty email with fictitious password',
    email: '',
    password: fictitiousPassword,
    error: apiMessages.invalidLoginRequest,
  },
  {
    id: 'API-09',
    title: 'Unknown email with empty password',
    email: unknownEmail,
    password: '',
    error: apiMessages.invalidLoginRequest,
  },
];

for (const { id, title, email, password, error } of rejectedLogins) {
  test(`${id}: ${title}`, async ({ api }) => {
    const result = await api.login(email, password);

    expect(result.status, `${id}: login status`).toBe(401);
    expect(readField(result.body, 'error') === error, `${id}: error is "${error}"`).toBe(true);
    expect(
      isObjectWithoutKeys(result.body, ['access_token']),
      `${id}: response has no access_token`,
    ).toBe(true);
  });
}

function requireToken(id: string, result: ApiResult): string {
  expect(result.status, `${id}: login status`).toBe(200);
  const token = readToken(result.body);
  expect(token !== undefined, `${id}: access_token is a non-empty string`).toBe(true);
  return token as string;
}

function requireSession(id: string, result: ApiResult): Session {
  const token = requireToken(id, result);
  const expiresIn = readField(result.body, 'expires_in');
  expect(
    isFinitePositiveNumber(expiresIn),
    `${id}: expires_in is a finite number greater than 0`,
  ).toBe(true);
  return { token, expiresIn: expiresIn as number };
}

function expectOwnAccount(id: string, result: ApiResult): void {
  expect(result.status, `${id}: authenticated account status`).toBe(200);
  expect(
    readField(result.body, 'email') === validAccount.email,
    `${id}: account email matches the logged-in account`,
  ).toBe(true);
}

function expectUnauthorizedAccount(id: string, result: ApiResult): void {
  expect(result.status, `${id}: unauthorized account status`).toBe(401);
  expect(
    readField(result.body, 'message') === apiMessages.unauthorized,
    `${id}: message is "${apiMessages.unauthorized}"`,
  ).toBe(true);
  expect(
    isObjectWithoutKeys(result.body, customerDataFields),
    `${id}: response has no customer account data`,
  ).toBe(true);
}
