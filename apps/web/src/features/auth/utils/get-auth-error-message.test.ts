import { expect, it } from 'vitest';
import { getAuthErrorMessage } from './get-auth-error-message';
it('does not expose internal server error messages', () => {
  expect(
    getAuthErrorMessage(new Error('Database error: private table and SQL details')),
  ).not.toContain('Database');
});
it.each(['user_already_exists', 'email_exists'])(
  'provides safe account guidance for %s',
  (code) => {
    expect(getAuthErrorMessage({ code })).toBe(
      'If you already have an account, sign in or reset your password.',
    );
  },
);
it('handles expired links and unconfirmed addresses', () => {
  expect(getAuthErrorMessage({ code: 'otp_expired' })).toContain('Request a new link');
  expect(getAuthErrorMessage({ code: 'email_not_confirmed' })).toContain('Confirm your email');
});
