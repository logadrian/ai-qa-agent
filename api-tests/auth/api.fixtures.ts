import { test as base, type TestInfo } from '@playwright/test';
import {
  assertSafeEnvironment,
  getLogout,
  getMe,
  postLogin,
  readToken,
  type ApiResult,
} from './api.client';

export type AuthApi = {
  login(email: string, password: string): Promise<ApiResult>;
  getMe(token?: string): Promise<ApiResult>;
  logout(token: string): Promise<ApiResult>;
};

export const test = base.extend<{ api: AuthApi }>({
  // Each test gets its own request context and token registry.
  api: async ({ playwright, baseURL, trace }, use, testInfo) => {
    assertSafeEnvironment();
    // Guards against a command-line override: traces would record tokens and bodies.
    if (trace !== 'off') {
      throw new Error('Tracing must be off for API tests.');
    }

    const context = await playwright.request.newContext({ baseURL });
    const activeTokens = new Set<string>();

    try {
      await use({
        async login(email, password) {
          const result = await postLogin(context, email, password);
          // Registered before the test can assert, including unexpected tokens.
          const token = readToken(result.body);
          if (token !== undefined) {
            activeTokens.add(token);
          }
          return result;
        },
        getMe: (token) => getMe(context, token),
        async logout(token) {
          const result = await getLogout(context, token);
          if (result.status === 200) {
            activeTokens.delete(token);
          }
          return result;
        },
      });
    } finally {
      // Cleanup never throws, so it cannot mask the original test failure.
      for (const token of activeTokens) {
        try {
          const result = await getLogout(context, token);
          if (result.status !== 200) {
            warnCleanup(testInfo, `token logout returned status ${result.status}`);
          }
        } catch {
          warnCleanup(testInfo, 'token logout request failed');
        }
      }
      activeTokens.clear();
      await context.dispose().catch(() => warnCleanup(testInfo, 'context disposal failed'));
    }
  },
});

export { expect } from '@playwright/test';

// Only fixed text and numeric status codes may be passed as the reason.
function warnCleanup(testInfo: TestInfo, reason: string): void {
  const description = `Cleanup warning: ${reason}`;
  testInfo.annotations.push({ type: 'cleanup-warning', description });
  console.warn(`${testInfo.title} - ${description}`);
}
