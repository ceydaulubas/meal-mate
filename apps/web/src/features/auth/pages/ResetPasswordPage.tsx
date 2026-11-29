import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordSchema, type ResetPasswordInput } from '@meal-mate/contracts';
import { useMutation } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { FullPageLoader } from '@/components/FullPageLoader';
import { updatePassword } from '../api/auth-api';
import { AuthCard } from '../components/AuthCard';
import { AuthField } from '../components/AuthField';
import { PasswordRequirements } from '../components/PasswordRequirements';
import { useAuth } from '../session/auth-context';
import { getAuthErrorMessage } from '../utils/get-auth-error-message';

export function ResetPasswordPage() {
  const { isLoading, isAuthenticated, isPasswordRecovery, authError, completePasswordRecovery } =
    useAuth();
  const [params] = useSearchParams();
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  const linkFailed =
    authError ||
    params.has('error') ||
    params.has('error_description') ||
    fragment.has('error') ||
    fragment.has('error_description');
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });
  const password = useWatch({ control, name: 'password' });
  const mutation = useMutation({
    mutationFn: (password: string) => updatePassword(password),
    onSuccess: () => {
      reset();
      completePasswordRecovery();
    },
  });

  if (isLoading) return <FullPageLoader message="Checking your reset link..." />;
  if (mutation.isSuccess)
    return (
      <AuthCard
        title="Password updated"
        description="Your new password is ready. Keep it somewhere safe."
        footer={
          <Link to="/dashboard" className="font-medium text-emerald-700">
            Continue to dashboard
          </Link>
        }
      >
        <p role="status" className="text-sm text-emerald-800">
          Your password has been changed.
        </p>
      </AuthCard>
    );
  // A URL parameter alone never authorizes this screen. Recovery must have been
  // established by a successful Supabase PASSWORD_RECOVERY event in this tab.
  if (linkFailed || !isAuthenticated || !isPasswordRecovery)
    return (
      <AuthCard
        title="Request a new reset link"
        description="This link is invalid, expired, already used, or was opened in another browser."
        footer={
          <Link to="/forgot-password" className="font-medium text-emerald-700">
            Request password reset
          </Link>
        }
      >
        <p className="text-sm text-slate-600">
          Request a new link and open it in the same browser. Reloading this page may require a new
          link.
        </p>
      </AuthCard>
    );
  return (
    <AuthCard
      title="Choose a new password"
      description="Create a unique password for your MealMate account."
      footer={
        <Link to="/forgot-password" className="font-medium text-emerald-700">
          Request another reset link
        </Link>
      }
    >
      <form
        noValidate
        className="space-y-5"
        onSubmit={handleSubmit(({ password }) => {
          if (isPasswordRecovery && !mutation.isPending) mutation.mutate(password);
        })}
      >
        <AuthField
          id="new-password"
          label="New password"
          type="password"
          autoComplete="new-password"
          registration={register('password')}
          error={errors.password?.message}
        />
        <PasswordRequirements value={password} />
        <AuthField
          id="confirm-password"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          registration={register('confirmPassword')}
          error={errors.confirmPassword?.message}
        />
        {mutation.isError ? (
          <p role="alert" className="text-sm text-red-800">
            {getAuthErrorMessage(mutation.error)}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={mutation.isPending}
          className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {mutation.isPending ? 'Updating password...' : 'Update password'}
        </button>
      </form>
    </AuthCard>
  );
}
