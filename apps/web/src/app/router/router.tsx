import { createBrowserRouter } from 'react-router';
import { AppLayout } from '@/app/layouts/AppLayout';
import { GuestOnlyRoute } from '@/features/auth/guards/GuestOnlyRoute';
import { ProtectedRoute } from '@/features/auth/guards/ProtectedRoute';
import { AuthCallbackPage } from '@/features/auth/pages/AuthCallbackPage';
import { AuthEmailPage } from '@/features/auth/pages/AuthEmailPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { SignUpPage } from '@/features/auth/pages/SignUpPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { HomePage } from '@/features/home/HomePage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      {
        element: <GuestOnlyRoute />,
        children: [
          { path: 'login', element: <LoginPage /> },
          { path: 'signup', element: <SignUpPage /> },
        ],
      },
      { path: 'auth/callback', element: <AuthCallbackPage /> },
      { path: 'forgot-password', element: <AuthEmailPage kind="recovery" /> },
      { path: 'auth/reset-password', element: <ResetPasswordPage /> },
      { path: 'auth/resend', element: <AuthEmailPage kind="confirmation" /> },
      {
        element: <ProtectedRoute />,
        children: [{ path: 'dashboard', element: <DashboardPage /> }],
      },
    ],
  },
]);
