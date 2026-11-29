import { Navigate, Outlet } from 'react-router';
import { FullPageLoader } from '@/components/FullPageLoader';
import { useAuth } from '../session/auth-context';

export function GuestOnlyRoute() {
  const { isAuthenticated, isLoading, isPasswordRecovery } = useAuth();

  if (isLoading) {
    return <FullPageLoader message="Checking your session..." />;
  }

  if (isAuthenticated) {
    return <Navigate to={isPasswordRecovery ? '/auth/reset-password' : '/dashboard'} replace />;
  }

  return <Outlet />;
}
