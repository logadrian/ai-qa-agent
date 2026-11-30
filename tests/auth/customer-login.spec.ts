import { test, expect } from '@playwright/test';
import { fictitiousPassword, malformedEmail, messages, unknownEmail } from './login.data';
import { login, openLoginPage } from './login.helpers';

// Negative login scenarios. Failure artifacts follow playwright.config.ts.
test.use({ testIdAttribute: 'data-test' });

test.beforeEach(async ({ page }) => {
  await openLoginPage(page);
});

// In each test the error is checked before the URL, so that the URL check
// happens after the submission has been processed.

test('TC02: Invalid credentials are rejected', async ({ page }) => {
  await login(page, unknownEmail, fictitiousPassword);

  const loginError = page.getByTestId('login-error');
  await expect(loginError).toBeVisible();
  await expect(loginError).toHaveText(messages.invalidCredentials);
  await expect(page).toHaveURL('/auth/login');
});

test('TC03: Both mandatory fields empty', async ({ page }) => {
  await login(page, '', '');

  const emailError = page.getByTestId('email-error');
  const passwordError = page.getByTestId('password-error');
  await expect(emailError).toBeVisible();
  await expect(emailError).toHaveText(messages.emailRequired);
  await expect(passwordError).toBeVisible();
  await expect(passwordError).toHaveText(messages.passwordRequired);
  await expect(page).toHaveURL('/auth/login');
});

test('TC04: Malformed email is rejected', async ({ page }) => {
  await login(page, malformedEmail, fictitiousPassword);

  const emailError = page.getByTestId('email-error');
  await expect(emailError).toBeVisible();
  await expect(emailError).toHaveText(messages.emailInvalid);
  await expect(page).toHaveURL('/auth/login');
});

test('TC06: Valid-format email with empty password', async ({ page }) => {
  await login(page, unknownEmail, '');

  const passwordError = page.getByTestId('password-error');
  await expect(passwordError).toBeVisible();
  await expect(passwordError).toHaveText(messages.passwordRequired);
  await expect(page).toHaveURL('/auth/login');
});

test('TC07: Empty email with fictitious password', async ({ page }) => {
  await login(page, '', fictitiousPassword);

  const emailError = page.getByTestId('email-error');
  await expect(emailError).toBeVisible();
  await expect(emailError).toHaveText(messages.emailRequired);
  await expect(page).toHaveURL('/auth/login');
});
