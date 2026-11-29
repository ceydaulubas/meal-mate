import { zodResolver } from '@hookform/resolvers/zod';
import { authEmailSchema, type AuthEmailInput } from '@meal-mate/contracts';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { AuthCard } from '../components/AuthCard';
import { AuthField } from '../components/AuthField';
import { useEmailRequest } from '../hooks/use-email-request';
import { getAuthErrorMessage } from '../utils/get-auth-error-message';

export function AuthEmailPage({ kind }: { kind: 'confirmation' | 'recovery' }) {
  const { mutation, remaining, disabled } = useEmailRequest(kind);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AuthEmailInput>({
    resolver: zodResolver(authEmailSchema),
    defaultValues: { email: '' },
  });
  return (
    <AuthCard
      title={kind === 'recovery' ? 'Reset your password' : 'Confirm your email'}
      description={
        kind === 'recovery'
          ? 'Enter your email to request a password reset link.'
          : 'Request a new link if you have not confirmed your email.'
      }
      footer={
        <Link to="/login" className="font-medium text-emerald-700">
          Back to sign in
        </Link>
      }
    >
      <form
        noValidate
        onSubmit={handleSubmit(({ email }) => {
          if (!disabled) mutation.mutate(email);
        })}
        className="space-y-5"
      >
        <AuthField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          registration={register('email')}
          error={errors.email?.message}
        />
        <button
          type="submit"
          disabled={disabled}
          className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {mutation.isPending
            ? 'Requesting link...'
            : remaining > 0
              ? `Try again in ${remaining}s`
              : 'Send link'}
        </button>
        {mutation.isError ? (
          <p role="alert" className="text-sm text-red-800">
            {getAuthErrorMessage(mutation.error)}
          </p>
        ) : null}
        {mutation.isSuccess ? (
          <p role="status" className="text-sm text-emerald-800">
            {kind === 'recovery'
              ? 'If an eligible account exists, a password reset link will arrive.'
              : 'If confirmation is needed for this address, a new link will arrive.'}{' '}
            Open the latest link in this browser.
          </p>
        ) : null}
      </form>
    </AuthCard>
  );
}
