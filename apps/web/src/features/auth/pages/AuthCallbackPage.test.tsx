import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthContext, type AuthContextValue } from '../session/auth-context';
import { AuthCallbackPage } from './AuthCallbackPage';

function renderCallback(path = '/auth/callback', overrides: Partial<AuthContextValue> = {}) {
  return render(
    <AuthContext.Provider
      value={{
        isPasswordRecovery: false,
        authError: null,
        completePasswordRecovery: () => undefined,
        user: null,
        isAuthenticated: false,
        isLoading: false,
        ...overrides,
      }}
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/dashboard" element={<p>Dashboard destination</p>} />
          <Route path="/auth/reset-password" element={<p>Reset password destination</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

afterEach(() => window.history.replaceState(null, '', '/'));

describe('AuthCallbackPage', () => {
  it('routes recovery to the new-password screen', async () => {
    renderCallback('/auth/callback', { isAuthenticated: true, isPasswordRecovery: true });
    expect(await screen.findByText('Reset password destination')).toBeInTheDocument();
  });
  it('does not turn a failed PKCE exchange into success using an old session', () => {
    renderCallback('/auth/callback', { isAuthenticated: true, authError: 'Link expired' });
    expect(screen.getByRole('alert')).toHaveTextContent('Link expired');
    expect(screen.queryByText('Dashboard destination')).not.toBeInTheDocument();
  });
  it('does not claim confirmation when opened without a session', () => {
    renderCallback();
    expect(screen.queryByText('Email confirmed')).not.toBeInTheDocument();
    expect(screen.getByText(/could not verify a session/)).toBeInTheDocument();
  });

  it('waits for session initialization', () => {
    renderCallback('/auth/callback', { isLoading: true });
    expect(screen.getByText('Completing sign-in...')).toBeInTheDocument();
  });

  it('redirects an authenticated callback to the dashboard', async () => {
    renderCallback('/auth/callback', {
      isAuthenticated: true,
      user: { id: 'alice', email: 'alice@example.com' },
    });
    expect(await screen.findByText('Dashboard destination')).toBeInTheDocument();
  });

  it('shows query errors even if a session already exists', () => {
    renderCallback('/auth/callback?error_description=Link%20expired', { isAuthenticated: true });
    expect(screen.getByRole('alert')).toHaveTextContent('Link expired');
    expect(screen.queryByText('Dashboard destination')).not.toBeInTheDocument();
  });

  it('shows fragment errors', () => {
    window.history.replaceState(
      null,
      '',
      '/auth/callback#error=access_denied&error_description=Link%20expired',
    );
    renderCallback();
    expect(screen.getByRole('alert')).toHaveTextContent('Link expired');
  });

  it('handles errors without a description', () => {
    renderCallback('/auth/callback?error=access_denied');
    expect(screen.getByRole('alert')).toHaveTextContent('access_denied');
  });
});
