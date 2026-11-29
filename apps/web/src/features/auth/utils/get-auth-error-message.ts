export function getAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  switch (code) {
    case 'invalid_credentials':
      return 'Email or password is incorrect.';
    case 'email_not_confirmed':
      return 'Confirm your email before signing in. You can request a new confirmation link below.';
    case 'weak_password':
      return 'Choose at least 8 characters with lowercase and uppercase letters, a number, and a symbol.';
    case 'same_password':
      return 'Choose a password different from your current password.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Please wait a minute before trying again.';
    case 'otp_expired':
    case 'flow_state_expired':
    case 'flow_state_not_found':
    case 'bad_code_verifier':
    case 'pkce_code_verifier_not_found':
      return 'This link is expired, already used, or was opened in another browser. Request a new link and open it in the same browser.';
    case 'provider_disabled':
    case 'oauth_provider_not_supported':
      return 'This sign-in method is currently unavailable. Please use email and password.';
    case 'session_not_found':
    case 'refresh_token_not_found':
      return 'Your session has expired. Request a new link or sign in again.';
    case 'user_already_exists':
    case 'email_exists':
      return 'If you already have an account, sign in or reset your password.';
  }
  if (error instanceof Error && error.message === 'Invalid login credentials') {
    return 'Email or password is incorrect.';
  }

  return 'We could not complete your request. Check your connection and try again.';
}
