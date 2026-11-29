import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithQueryClient } from '@/test/render';
import { signInWithGoogle } from '../api/auth-api';
import { GoogleSignInButton } from './GoogleSignInButton';

vi.mock('../api/auth-api', () => ({ signInWithGoogle: vi.fn() }));
beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(() => vi.unstubAllEnvs());

describe('Google sign in', () => {
  it('explains unavailable Google sign-in on click without navigating to a broken provider', async () => {
    vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'false');
    renderWithQueryClient(<GoogleSignInButton />);
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(await screen.findByRole('status')).toHaveTextContent('continue with your email');
    expect(signInWithGoogle).not.toHaveBeenCalled();
  });
  it('can be activated with the keyboard and retains an accessible icon label', async () => {
    vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'true');
    vi.mocked(signInWithGoogle).mockResolvedValue(undefined);
    renderWithQueryClient(<GoogleSignInButton />);
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(signInWithGoogle).toHaveBeenCalledOnce();
  });
  it('starts OAuth and prevents duplicate clicks during redirect', async () => {
    vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'true');
    vi.mocked(signInWithGoogle).mockResolvedValue(undefined);
    renderWithQueryClient(<GoogleSignInButton />);
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(signInWithGoogle).toHaveBeenCalledOnce();
    expect(await screen.findByRole('button', { name: 'Connecting to Google...' })).toBeDisabled();
  });
  it('shows provider failures and permits retry', async () => {
    vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'true');
    vi.mocked(signInWithGoogle).mockRejectedValue({ code: 'provider_disabled' });
    renderWithQueryClient(<GoogleSignInButton />);
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('currently unavailable');
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeEnabled();
  });
});
