import { useState } from 'react';
import { useIsMutating } from '@tanstack/react-query';
import { Outlet, useLocation, useNavigate, useOutletContext } from 'react-router';
import { AuthCard } from '../components/AuthCard';
import { ConfirmationNotice } from '../components/ConfirmationNotice';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { LoginForm } from '../components/LoginForm';
import { SignUpForm } from '../components/SignUpForm';

type AuthMode = 'login' | 'signup';
interface AuthFormContext {
  email: string;
  onEmailChange: (value: string) => void;
  onConfirmation: (email: string) => void;
}

// This parent stays mounted when /login and /signup change. Only the form in
// its Outlet switches; email is retained while passwords stay inside each form.
export function AuthPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const mode: AuthMode = location.pathname === '/signup' ? 'signup' : 'login';
  const [email, setEmail] = useState('');
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const confirmationVisible = mode === 'signup' && confirmationEmail !== null;
  const busy = useIsMutating({ mutationKey: ['auth'] }) > 0;

  function changeMode(next: AuthMode) {
    if (busy || (next === mode && !confirmationVisible)) return;
    setConfirmationEmail(null);
    void navigate(next === 'signup' ? '/signup' : '/login', { state: location.state });
  }

  return (
    <AuthCard
      title={
        confirmationVisible
          ? 'Check your inbox'
          : mode === 'login'
            ? 'Welcome back'
            : 'Create your account'
      }
      description={
        confirmationVisible
          ? 'If this address can be registered, a confirmation link will arrive. If you already have an account, sign in or reset your password.'
          : mode === 'login'
            ? 'Your kitchen, recipes and plans—all in one place.'
            : 'A personal space for your next great meal.'
      }
      footer={
        confirmationVisible ? undefined : (
          <>
            {mode === 'login' ? 'New to MealMate?' : 'Already have an account?'}{' '}
            <button
              type="button"
              disabled={busy}
              onClick={() => changeMode(mode === 'login' ? 'signup' : 'login')}
              className="rounded font-semibold text-emerald-700 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
            >
              {mode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </>
        )
      }
    >
      <div
        role="group"
        aria-label="Account access"
        className="mb-7 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1"
      >
        {(['login', 'signup'] as const).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={mode === item}
            aria-controls="auth-form"
            disabled={busy}
            onClick={() => changeMode(item)}
            className={`min-h-11 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60 ${mode === item ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            {item === 'login' ? 'Sign in' : 'Sign up'}
          </button>
        ))}
      </div>
      <div id="auth-form">
        {confirmationVisible ? (
          <ConfirmationNotice email={confirmationEmail!} onSignIn={() => changeMode('login')} />
        ) : (
          <>
            <GoogleSignInButton disabled={busy} />
            <Outlet
              context={
                {
                  email,
                  onEmailChange: setEmail,
                  onConfirmation: setConfirmationEmail,
                } satisfies AuthFormContext
              }
            />
          </>
        )}
      </div>
    </AuthCard>
  );
}

export function AuthFormPanel({ mode }: { mode: AuthMode }) {
  const context = useOutletContext<AuthFormContext>();
  return mode === 'login' ? (
    <LoginForm email={context.email} onEmailChange={context.onEmailChange} />
  ) : (
    <SignUpForm {...context} />
  );
}
