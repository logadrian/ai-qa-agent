import { defineConfig } from '@playwright/test';
import { assertSafeEnvironment } from './api-tests/auth/api.client';

assertSafeEnvironment();

// Separate from playwright.config.ts because reporters apply to a whole config:
// API runs must stay out of the UI HTML and JSON reports.
// Do not override workers, retries, trace or reporters on the command line.
export default defineConfig({
  testDir: './api-tests',
  testMatch: '**/*.api.spec.ts',
  outputDir: './test-results/api',
  preserveOutput: 'never',

  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  // Leaves room for several requests, each with its own shorter timeout.
  timeout: 60_000,

  // Keep to `list` until the offline leak check has been completed.
  reporter: 'list',

  use: {
    baseURL: 'https://api.practicesoftwaretesting.com/',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },

  // No browser or device settings: the tests use APIRequestContext only.
  projects: [{ name: 'api' }],
});
