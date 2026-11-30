// Test data and expected messages for customer login (test-plans/customer-login.md).
//
// WARNING: use PUBLIC DEMO credentials only.
// Do not set LOGIN_EMAIL or LOGIN_PASSWORD to private credentials: with the
// current reporting configuration, filled values and errors can be recorded in
// the HTML and JSON reports, and CI uploads the HTML report.

export const validAccount = {
  email: 'customer@practicesoftwaretesting.com',
  password: 'welcome01',
};

export const unknownEmail = 'qa-example@example.invalid';
export const malformedEmail = 'qa-example.invalid';
export const fictitiousPassword = 'Fictitious-Pass-123';

// Human-approved expectations for the demo MVP, not official requirements.
export const messages = {
  invalidCredentials: 'Invalid email or password',
  emailRequired: 'Email is required',
  passwordRequired: 'Password is required',
  emailInvalid: 'Email format is invalid',
};
