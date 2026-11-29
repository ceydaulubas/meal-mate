import { Navigate, Outlet, useLocation } from 'react-router';
import { FullPageLoader } from '@/components/FullPageLoader';
import { useAuth } from '../session/auth-context';

export function ProtectedRoute() {
  const { isAuthenticated, isLoading, isPasswordRecovery } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <FullPageLoader message="Checking your session..." />;
  }

  if (!isAuthenticated) {
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    );
  }

  if (isPasswordRecovery) return <Navigate to="/auth/reset-password" replace />;
  return <Outlet />;
}
