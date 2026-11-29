import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { signInWithGoogle } from '../api/auth-api';
import { getAuthErrorMessage } from '../utils/get-auth-error-message';

export function GoogleSignInButton({ disabled = false }: { disabled?: boolean }) {
  const enabled = import.meta.env.VITE_GOOGLE_AUTH_ENABLED === 'true';
  const [showUnavailable, setShowUnavailable] = useState(false);
  const mutation = useMutation({ mutationKey: ['auth', 'google'], mutationFn: signInWithGoogle });
  const connecting = mutation.isPending || mutation.isSuccess;
  return (
    <div className="mb-7 space-y-4">
      <button
        type="button"
        aria-label={connecting ? 'Connecting to Google...' : 'Continue with Google'}
        title="Continue with Google"
        aria-busy={connecting}
        onClick={() => {
          if (!enabled) {
            setShowUnavailable(true);
            return;
          }
          mutation.mutate();
        }}
        disabled={disabled || connecting}
        className="mx-auto grid size-14 cursor-pointer place-items-center rounded-2xl border border-slate-200 bg-white shadow-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-4 disabled:cursor-wait disabled:opacity-60"
      >
        {connecting ? (
          <span
            aria-hidden="true"
            className="size-6 animate-spin rounded-full border-2 border-slate-200 border-t-emerald-700 motion-reduce:animate-none"
          />
        ) : (
          <svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 48 48">
            <path
              fill="#4285F4"
              d="M43.61 24.46c0-1.36-.12-2.66-.35-3.92H24v7.42h11a9.4 9.4 0 0 1-4.08 6.17v5h6.61c3.87-3.56 6.08-8.8 6.08-14.67Z"
            />
            <path
              fill="#34A853"
              d="M24 44c5.5 0 10.11-1.82 13.48-4.95l-6.61-5c-1.83 1.23-4.17 1.96-6.87 1.96-5.3 0-9.79-3.58-11.4-8.4H5.78v5.15A20.36 20.36 0 0 0 24 44Z"
            />
            <path
              fill="#FBBC05"
              d="M12.6 27.61a12.21 12.21 0 0 1 0-7.22v-5.15H5.78a20.02 20.02 0 0 0 0 17.52l6.82-5.15Z"
            />
            <path
              fill="#EA4335"
              d="M24 11.99c2.99 0 5.67 1.03 7.78 3.05l5.84-5.84C34.1 5.92 29.5 4 24 4A20.36 20.36 0 0 0 5.78 15.24l6.82 5.15c1.61-4.82 6.1-8.4 11.4-8.4Z"
            />
          </svg>
        )}
      </button>
      {showUnavailable ? (
        <p
          role="status"
          className="rounded-xl bg-slate-50 px-4 py-3 text-center text-sm leading-6 text-slate-600"
        >
          Google sign-in is not available yet. You can continue with your email below.
        </p>
      ) : null}
      {mutation.isError ? (
        <p role="alert" className="text-sm text-red-800">
          {getAuthErrorMessage(mutation.error)}
        </p>
      ) : null}
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-xs text-slate-500">or continue with email</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>
    </div>
  );
}
