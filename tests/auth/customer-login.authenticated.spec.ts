import { test, expect } from '@playwright/test';
import { validAccount } from './login.data';
import { login, openLoginPage } from './login.helpers';

// Authenticated scenarios. Trace, screenshot and video are disabled for this
// whole file because they could capture credentials or session tokens.
// Use public demo credentials only (see login.data.ts).
test.use({
  testIdAttribute: 'data-test',
  trace: 'off',
  screenshot: 'off',
  video: 'off',
});

test.beforeEach(async ({ page }) => {
  await openLoginPage(page);
});

test('TC01: Registered customer logs in', async ({ page }) => {
  await login(page, validAccount.email, validAccount.password);

  await expect(page).toHaveURL('/account');
  await expect(page.getByRole('heading', { level: 1, name: 'My account' })).toBeVisible();
  await expect(page.getByTestId('nav-menu')).toBeVisible();
});

test('TC05: Authenticated customer logs out', async ({ page }) => {
  // Precondition: this test performs its own login.
  await login(page, validAccount.email, validAccount.password);
  await expect(page.getByTestId('nav-menu')).toBeVisible();

  await page.getByTestId('nav-menu').click();
  await page.getByTestId('nav-sign-out').click();

  await expect(page).toHaveURL('/auth/login');
  await expect(page.getByTestId('nav-sign-in')).toBeVisible();

  await page.goto('/account');
  await expect(page).toHaveURL('/auth/login');
});
