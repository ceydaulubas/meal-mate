import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, it } from 'vitest';
import { AuthContext } from '../session/auth-context';
import { GuestOnlyRoute } from './GuestOnlyRoute';

it('does not send an active recovery session from login to the dashboard', async () => {
  render(
    <AuthContext.Provider
      value={{
        user: { id: 'alice', email: 'alice@example.com' },
        isLoading: false,
        isAuthenticated: true,
        isPasswordRecovery: true,
        authError: null,
        completePasswordRecovery: () => undefined,
      }}
    >
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route element={<GuestOnlyRoute />}>
            <Route path="/login" element={<p>Login</p>} />
          </Route>
          <Route path="/dashboard" element={<p>Dashboard destination</p>} />
          <Route path="/auth/reset-password" element={<p>Recovery destination</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  expect(await screen.findByText('Recovery destination')).toBeInTheDocument();
  expect(screen.queryByText('Dashboard destination')).not.toBeInTheDocument();
});
