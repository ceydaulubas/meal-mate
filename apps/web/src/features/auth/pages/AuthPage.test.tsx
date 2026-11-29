import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithQueryClient } from '@/test/render';
import { signIn, signUp } from '../api/auth-api';
import { AuthFormPanel, AuthPage } from './AuthPage';

vi.mock('../api/auth-api', () => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  signInWithGoogle: vi.fn(),
  resendConfirmation: vi.fn(),
}));

function renderAuth(path = '/login', state: unknown = null) {
  const router = createMemoryRouter(
    [
      {
        element: <AuthPage />,
        children: [
          { path: '/login', element: <AuthFormPanel mode="login" /> },
          { path: '/signup', element: <AuthFormPanel mode="signup" /> },
        ],
      },
      { path: '/dashboard', element: <p>Dashboard destination</p> },
    ],
    { initialEntries: [{ pathname: path, state }] },
  );
  return { router, ...renderWithQueryClient(<RouterProvider router={router} />) };
}

const modeButton = (name: string) =>
  within(screen.getByRole('group', { name: 'Account access' })).getByRole('button', { name });
const loginSubmit = () =>
  within(screen.getByRole('form', { name: 'Sign in with email' })).getByRole('button', {
    name: 'Sign in',
  });

beforeEach(() => vi.resetAllMocks());

describe('shared authentication screen', () => {
  it('switches paths while keeping the card and Google button mounted, retaining only email', async () => {
    const user = userEvent.setup();
    const { router } = renderAuth();
    const switcher = screen.getByRole('group', { name: 'Account access' });
    const google = screen.getByRole('button', { name: 'Continue with Google' });
    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Password'), 'private-password');
    await user.click(modeButton('Sign up'));
    expect(router.state.location.pathname).toBe('/signup');
    expect(screen.getByRole('group', { name: 'Account access' })).toBe(switcher);
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBe(google);
    expect(screen.getByLabelText('Email')).toHaveValue('alice@example.com');
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.getByLabelText('Display name')).toBeInTheDocument();
    expect(modeButton('Sign up')).toHaveAttribute('aria-pressed', 'true');
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByLabelText('Email')).toHaveValue('alice@example.com');
    expect(screen.queryByLabelText('Display name')).not.toBeInTheDocument();
  });

  it('supports direct signup links and footer-button switching', async () => {
    const user = userEvent.setup();
    const { router } = renderAuth('/signup');
    expect(modeButton('Sign up')).toHaveAttribute('aria-pressed', 'true');
    await user.click(
      screen
        .getAllByRole('button', { name: 'Sign in' })
        .find((button) => button.getAttribute('aria-pressed') === null)!,
    );
    expect(router.state.location.pathname).toBe('/login');
    await user.click(screen.getByRole('button', { name: 'Create an account' }));
    expect(router.state.location.pathname).toBe('/signup');
  });

  it('validates login without calling the API', async () => {
    renderAuth();
    await userEvent.click(loginSubmit());
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
  });

  it('preserves the protected-route return location when switching forms', async () => {
    vi.mocked(signIn).mockResolvedValue(undefined);
    const user = userEvent.setup();
    const { router } = renderAuth('/login', { from: '/dashboard?tab=week' });
    await user.click(modeButton('Sign up'));
    await user.click(modeButton('Sign in'));
    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Password'), 'oldpass');
    await user.click(loginSubmit());
    expect(await screen.findByText('Dashboard destination')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?tab=week');
    expect(signIn).toHaveBeenCalledWith({ email: 'alice@example.com', password: 'oldpass' });
  });

  it('shows login failures inside the shared card', async () => {
    vi.mocked(signIn).mockRejectedValue(new Error('Invalid login credentials'));
    const user = userEvent.setup();
    renderAuth();
    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(loginSubmit());
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
  });

  it('validates signup fields and password requirements', async () => {
    renderAuth('/signup');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Display name is required.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument();
    expect(signUp).not.toHaveBeenCalled();
  });

  it('shows confirmation inline and can switch back to login afterward', async () => {
    vi.mocked(signUp).mockResolvedValue({ requiresEmailConfirmation: true });
    const user = userEvent.setup();
    const { router } = renderAuth('/signup');
    await user.type(screen.getByLabelText('Display name'), 'Alice');
    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Password'), 'Supersecret1!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('heading', { name: 'Check your inbox' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/signup');
    expect(screen.getByText('alice@example.com')).toBeInTheDocument();
    await user.click(modeButton('Sign in'));
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('alice@example.com');
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('prevents switching away while a request is pending', async () => {
    let finish!: () => void;
    vi.mocked(signIn).mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const user = userEvent.setup();
    renderAuth();
    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Password'), 'oldpass');
    await user.click(loginSubmit());
    expect(modeButton('Sign up')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Create an account' })).toBeDisabled();
    await act(async () => finish());
  });
});
