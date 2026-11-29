import { Link } from 'react-router';
import { useEmailRequest } from '../hooks/use-email-request';
import { getAuthErrorMessage } from '../utils/get-auth-error-message';

export function ConfirmationNotice({ email, onSignIn }: { email: string; onSignIn: () => void }) {
  const { mutation, remaining, disabled } = useEmailRequest('confirmation', 60);
  return (
    <>
      <p className="text-sm text-slate-700">
        Email address: <span className="font-semibold">{email}</span>
      </p>
      <p className="mt-3 text-sm text-slate-600">
        Open the latest link in the same browser where you requested it. Check your spam folder too.
      </p>
      <button
        type="button"
        disabled={disabled}
        onClick={() => mutation.mutate(email)}
        className="mt-5 w-full rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-60"
      >
        {mutation.isPending
          ? 'Requesting link...'
          : remaining > 0
            ? `Resend in ${remaining}s`
            : 'Resend confirmation email'}
      </button>
      {mutation.isSuccess ? (
        <p role="status" className="mt-3 text-sm text-emerald-800">
          If confirmation is needed for this address, a new link will arrive.
        </p>
      ) : null}
      {mutation.isError ? (
        <p role="alert" className="mt-3 text-sm text-red-800">
          {getAuthErrorMessage(mutation.error)}
        </p>
      ) : null}
      <div className="mt-5 text-center text-sm">
        <button type="button" onClick={onSignIn} className="font-medium text-emerald-700">
          Sign in
        </button>
        {' · '}
        <Link to="/forgot-password" className="font-medium text-emerald-700">
          Reset password
        </Link>
      </div>
    </>
  );
}
