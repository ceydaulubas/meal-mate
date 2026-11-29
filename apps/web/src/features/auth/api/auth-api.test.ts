import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  requestPasswordReset,
  resendConfirmation,
  signIn,
  signInWithGoogle,
  signUp,
  updatePassword,
} from './auth-api';

const auth = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  resend: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  signInWithOAuth: vi.fn(),
}));
vi.mock('@/lib/supabase/client', () => ({ getSupabaseClient: () => ({ auth }) }));
const input = { displayName: 'Alice', email: 'Alice@Example.com', password: 'Secret12.' };

beforeEach(() => {
  vi.resetAllMocks();
  for (const method of Object.values(auth)) method.mockResolvedValue({ data: {}, error: null });
  auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
});

describe('auth API', () => {
  it('normalizes emails and requests confirmation without claiming delivery', async () => {
    await expect(signUp(input)).resolves.toEqual({ requiresEmailConfirmation: true });
    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'alice@example.com',
      password: input.password,
      options: {
        data: { display_name: 'Alice' },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  });
  it.each(['user_already_exists', 'email_exists'])(
    'returns neutral guidance for %s',
    async (code) => {
      auth.signUp.mockResolvedValue({
        data: { session: null },
        error: { code, message: 'Already exists' },
      });
      await expect(signUp(input)).resolves.toEqual({ requiresEmailConfirmation: true });
    },
  );
  it('also handles legacy duplicate errors without leaking account existence', async () => {
    auth.signUp.mockResolvedValue({ data: {}, error: { message: 'User already registered' } });
    await expect(signUp(input)).resolves.toEqual({ requiresEmailConfirmation: true });
  });
  it('does not interpret an obfuscated signup response as proof of a new account', async () => {
    auth.signUp.mockResolvedValue({
      data: { session: null, user: { identities: [] } },
      error: null,
    });
    await expect(signUp(input)).resolves.toEqual({ requiresEmailConfirmation: true });
  });
  it('preserves an immediate signup session', async () => {
    auth.signUp.mockResolvedValue({ data: { session: { user: { id: 'alice' } } }, error: null });
    await expect(signUp(input)).resolves.toEqual({ requiresEmailConfirmation: false });
  });
  it('rejects weak new passwords before making a request', async () => {
    await expect(signUp({ ...input, password: 'password' })).rejects.toThrow();
    await expect(updatePassword('password')).rejects.toThrow();
    expect(auth.signUp).not.toHaveBeenCalled();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it('allows existing users to sign in with older passwords', async () => {
    await signIn({ email: ' ALICE@example.com ', password: 'oldpass' });
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'alice@example.com',
      password: 'oldpass',
    });
  });
  it('resends only signup confirmations to the allowlisted callback', async () => {
    await resendConfirmation(' ALICE@example.com ');
    expect(auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'alice@example.com',
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
  });
  it('requests recovery with a dedicated reset destination', async () => {
    await requestPasswordReset('alice@example.com');
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('alice@example.com', {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
  });
  it('updates the password through the current authenticated session', async () => {
    await updatePassword(input.password);
    expect(auth.updateUser).toHaveBeenCalledWith({ password: input.password });
  });
  it('starts Google OAuth with identity scopes only', async () => {
    await signInWithGoogle();
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        scopes: 'openid email profile',
        queryParams: { prompt: 'select_account' },
      },
    });
  });
  it('propagates provider and rate-limit failures for the UI to handle', async () => {
    const error = { code: 'over_email_send_rate_limit', message: 'rate limit' };
    auth.resend.mockResolvedValue({ error });
    await expect(resendConfirmation('alice@example.com')).rejects.toBe(error);
  });
});
