import type { Page } from '@playwright/test';

// These helpers rely on the calling spec setting testIdAttribute to 'data-test'.

export async function openLoginPage(page: Page): Promise<void> {
  await page.goto('/auth/login');
}

// Sets both field values explicitly and submits the login form.
export async function login(page: Page, email: string, password: string): Promise<void> {
  await page.getByTestId('email').fill(email);
  await page.getByTestId('password').fill(password);
  await page.getByTestId('login-submit').click();
}