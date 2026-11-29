import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithQueryClient } from '@/test/render';
import { AuthContext, type AuthContextValue } from '../session/auth-context';
import { updatePassword } from '../api/auth-api';
import { ResetPasswordPage } from './ResetPasswordPage';

vi.mock('../api/auth-api', () => ({ updatePassword: vi.fn() }));
const complete = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
});
function renderReset(overrides: Partial<AuthContextValue> = {}, path = '/auth/reset-password') {
  return renderWithQueryClient(
    <AuthContext.Provider
      value={{
        user: { id: 'alice', email: 'alice@example.com' },
        isAuthenticated: true,
        isLoading: false,
        isPasswordRecovery: true,
        authError: null,
        completePasswordRecovery: complete,
        ...overrides,
      }}
    >
      <MemoryRouter initialEntries={[path]}>
        <ResetPasswordPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('password reset', () => {
  it('cannot be authorized by a recovery URL parameter', () => {
    renderReset({ isPasswordRecovery: false }, '/auth/reset-password?type=recovery');
    expect(screen.getByRole('heading', { name: 'Request a new reset link' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Update password' })).not.toBeInTheDocument();
  });
  it('rejects unauthenticated and failed callback sessions', () => {
    renderReset({ isAuthenticated: false, authError: 'Link expired' });
    expect(screen.getByRole('link', { name: 'Request password reset' })).toBeInTheDocument();
  });
  it('rejects callback errors even with an older recovery session', () => {
    renderReset({}, '/auth/reset-password?error=access_denied');
    expect(screen.getByRole('heading', { name: 'Request a new reset link' })).toBeInTheDocument();
  });
  it('validates confirmation before updating', async () => {
    const user = userEvent.setup();
    renderReset();
    await user.type(screen.getByLabelText('New password'), 'Secret12.');
    await user.type(screen.getByLabelText('Confirm password'), 'Different12.');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByText('Passwords must match.')).toBeInTheDocument();
    expect(updatePassword).not.toHaveBeenCalled();
  });
  it('saves a strong password and completes recovery only after success', async () => {
    vi.mocked(updatePassword).mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderReset();
    await user.type(screen.getByLabelText('New password'), 'Secret12.');
    await user.type(screen.getByLabelText('Confirm password'), 'Secret12.');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByRole('heading', { name: 'Password updated' })).toBeInTheDocument();
    expect(updatePassword).toHaveBeenCalledWith('Secret12.');
    expect(complete).toHaveBeenCalledOnce();
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
  });
  it('keeps recovery active when the server rejects an update', async () => {
    vi.mocked(updatePassword).mockRejectedValue({ code: 'same_password' });
    const user = userEvent.setup();
    renderReset();
    await user.type(screen.getByLabelText('New password'), 'Secret12.');
    await user.type(screen.getByLabelText('Confirm password'), 'Secret12.');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'different from your current password',
    );
    expect(complete).not.toHaveBeenCalled();
  });
});
