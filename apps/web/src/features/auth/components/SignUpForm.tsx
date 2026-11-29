import { zodResolver } from '@hookform/resolvers/zod';
import { signUpSchema, type SignUpInput } from '@meal-mate/contracts';
import { useForm, useWatch } from 'react-hook-form';
import { AuthField } from './AuthField';
import { getAuthErrorMessage } from '../utils/get-auth-error-message';
import { useSignUp } from '../hooks/use-sign-up';
import { PasswordRequirements } from './PasswordRequirements';

export function SignUpForm({
  email,
  onEmailChange,
  onConfirmation,
}: {
  email: string;
  onEmailChange: (value: string) => void;
  onConfirmation: (email: string) => void;
}) {
  const signUpMutation = useSignUp();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { displayName: '', email, password: '' },
  });
  const password = useWatch({ control, name: 'password' });

  const onSubmit = handleSubmit((values) => {
    signUpMutation.mutate(values, {
      onSuccess: (result) => {
        if (result.requiresEmailConfirmation) onConfirmation(values.email);
      },
    });
  });

  const errorMessage = signUpMutation.isError
    ? getAuthErrorMessage(signUpMutation.error)
    : undefined;

  return (
    <form
      aria-label="Create account with email"
      onSubmit={onSubmit}
      noValidate
      className="space-y-5"
    >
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
        registration={register('email', { onChange: (event) => onEmailChange(event.target.value) })}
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
        className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-emerald-700/60"
      >
        {signUpMutation.isPending ? 'Creating account...' : 'Create account'}
      </button>
    </form>
  );
}
