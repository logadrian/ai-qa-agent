// Expected API values (test-plans/customer-login.md, section 7).
// Login test data is reused from tests/auth/login.data.ts.

// Human-approved expectations for the demo MVP, not official contractual requirements.
export const apiMessages = {
  unauthorized: 'Unauthorized',
  invalidLoginRequest: 'Invalid login request',
};

// Known customer fields that must be absent from unauthorized responses.
// Other non-sensitive error metadata is allowed.
export const customerDataFields = [
  'id',
  'email',
  'first_name',
  'last_name',
  'address',
  'phone',
  'dob',
];
