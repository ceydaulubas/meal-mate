import { zodResolver } from '@hookform/resolvers/zod';
import { signUpSchema, type SignUpInput } from '@meal-mate/contracts';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { ConfirmationNotice } from '../components/ConfirmationNotice';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { AuthCard } from '../components/AuthCard';
import { AuthField } from '../components/AuthField';
import { PasswordRequirements } from '../components/PasswordRequirements';
import { getAuthErrorMessage } from '../utils/get-auth-error-message';
import { useSignUp } from '../hooks/use-sign-up';

export function SignUpPage() {
  const navigate = useNavigate();
  const signUpMutation = useSignUp();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { displayName: '', email: '', password: '' },
  });

  const password = useWatch({ control, name: 'password' });

  const onSubmit = handleSubmit((values) => {
    signUpMutation.mutate(values);
  });

  const needsEmailConfirmation =
    signUpMutation.isSuccess && signUpMutation.data.requiresEmailConfirmation;

  if (needsEmailConfirmation) {
    return (
      <AuthCard
        title="Check your inbox"
        description="If this address can be registered, a confirmation link will arrive."
      >
        <ConfirmationNotice
          email={signUpMutation.variables.email}
          onSignIn={() => void navigate('/login')}
        />
      </AuthCard>
    );
  }

  const errorMessage = signUpMutation.isError
    ? getAuthErrorMessage(signUpMutation.error)
    : undefined;

  return (
    <AuthCard
      title="Create your account"
      description="Start with your own space. Shared spaces and meal planning come next."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-emerald-700 hover:text-emerald-800">
            Sign in
          </Link>
        </>
      }
    >
      <GoogleSignInButton />
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {errorMessage ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            {errorMessage}
          </p>
        ) : null}

        <AuthField
          id="display-name"
          label="Display name"
          autoComplete="name"
          registration={register('displayName')}
          error={errors.displayName?.message}
        />

        <AuthField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          registration={register('email')}
          error={errors.email?.message}
        />

        <AuthField
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          registration={register('password')}
          error={errors.password?.message}
          hint="Use a unique password. Maximum 72 UTF-8 bytes."
        />

        <PasswordRequirements value={password} />

        <button
          type="submit"
          disabled={signUpMutation.isPending}
          className="inline-flex w-full items-center justify-center rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-emerald-700/60"
        >
          {signUpMutation.isPending ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </AuthCard>
  );
}
