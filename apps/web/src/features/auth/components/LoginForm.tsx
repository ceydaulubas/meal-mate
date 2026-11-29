import { zodResolver } from '@hookform/resolvers/zod';
import { signInSchema, type SignInInput } from '@meal-mate/contracts';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { AuthField } from './AuthField';
import { getAuthErrorMessage } from '../utils/get-auth-error-message';
import { useSignIn } from '../hooks/use-sign-in';

export function LoginForm({
  email,
  onEmailChange,
}: {
  email: string;
  onEmailChange: (value: string) => void;
}) {
  const signInMutation = useSignIn();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email, password: '' },
  });

  const onSubmit = handleSubmit((values) => {
    signInMutation.mutate(values);
  });

  const errorMessage = signInMutation.isError
    ? getAuthErrorMessage(signInMutation.error)
    : undefined;

  return (
    <form aria-label="Sign in with email" onSubmit={onSubmit} noValidate className="space-y-5">
      {errorMessage ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {errorMessage}
        </p>
      ) : null}

      <AuthField
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        registration={register('email', { onChange: (event) => onEmailChange(event.target.value) })}
        error={errors.email?.message}
      />

      <AuthField
        id="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        registration={register('password')}
        error={errors.password?.message}
      />
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        <Link to="/forgot-password" className="font-medium text-emerald-700">
          Forgot password?
        </Link>
        <Link to="/auth/resend" className="font-medium text-emerald-700">
          Resend confirmation
        </Link>
      </div>

      <button
        type="submit"
        disabled={signInMutation.isPending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-emerald-700/60"
      >
        {signInMutation.isPending ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  );
}
