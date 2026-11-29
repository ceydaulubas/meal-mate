import type { AuthError } from '@supabase/supabase-js';
import {
  emailSchema,
  signUpPasswordSchema,
  type SignInInput,
  type SignUpInput,
} from '@meal-mate/contracts';
import { getSupabaseClient } from '@/lib/supabase/client';

export interface SignUpResult {
  requiresEmailConfirmation: boolean;
}

function throwAuthError(error: AuthError | null): void {
  if (error) {
    throw error;
  }
}

function isExistingAccount(error: AuthError | null): boolean {
  return (
    !!error &&
    (['user_already_exists', 'email_exists'].includes(error.code ?? '') ||
      error.message === 'User already registered')
  );
}

const confirmationRedirect = () => `${window.location.origin}/auth/callback`;

export async function signUp(input: SignUpInput): Promise<SignUpResult> {
  const { data, error } = await getSupabaseClient().auth.signUp({
    email: emailSchema.parse(input.email),
    password: signUpPasswordSchema.parse(input.password),
    options: {
      data: { display_name: input.displayName },
      emailRedirectTo: confirmationRedirect(),
    },
  });

  // Do not expose whether an email is registered, or inspect returned identities
  // to defeat Supabase's enumeration protection. Both paths show neutral guidance.
  if (isExistingAccount(error)) return { requiresEmailConfirmation: true };
  throwAuthError(error);

  return { requiresEmailConfirmation: data.session === null };
}

export async function signIn(input: SignInInput): Promise<void> {
  const { error } = await getSupabaseClient().auth.signInWithPassword({
    email: emailSchema.parse(input.email),
    password: input.password,
  });

  throwAuthError(error);
}

export async function resendConfirmation(email: string): Promise<void> {
  const { error } = await getSupabaseClient().auth.resend({
    type: 'signup',
    email: emailSchema.parse(email),
    options: { emailRedirectTo: confirmationRedirect() },
  });
  if (!isExistingAccount(error)) throwAuthError(error);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await getSupabaseClient().auth.resetPasswordForEmail(emailSchema.parse(email), {
    redirectTo: `${window.location.origin}/auth/reset-password`,
  });
  throwAuthError(error);
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await getSupabaseClient().auth.updateUser({
    password: signUpPasswordSchema.parse(password),
  });
  throwAuthError(error);
}

export async function signInWithGoogle(): Promise<void> {
  const { error } = await getSupabaseClient().auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: confirmationRedirect(),
      scopes: 'openid email profile',
      queryParams: { prompt: 'select_account' },
    },
  });
  throwAuthError(error);
}

export async function signOut(): Promise<void> {
  const { error } = await getSupabaseClient().auth.signOut();
  throwAuthError(error);
}
