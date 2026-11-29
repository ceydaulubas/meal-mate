import { createBrowserRouter } from 'react-router';
import { AppLayout } from '@/app/layouts/AppLayout';
import { GuestOnlyRoute } from '@/features/auth/guards/GuestOnlyRoute';
import { ProtectedRoute } from '@/features/auth/guards/ProtectedRoute';
import { AuthCallbackPage } from '@/features/auth/pages/AuthCallbackPage';
import { AuthPage, AuthFormPanel } from '@/features/auth/pages/AuthPage';
import { AuthEmailPage } from '@/features/auth/pages/AuthEmailPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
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
          {
            element: <AuthPage />,
            children: [
              { path: 'login', element: <AuthFormPanel mode="login" /> },
              { path: 'signup', element: <AuthFormPanel mode="signup" /> },
            ],
          },
        ],
      },
      { path: 'auth/callback', element: <AuthCallbackPage /> },
      { path: 'forgot-password', element: <AuthEmailPage kind="recovery" /> },
      { path: 'auth/resend', element: <AuthEmailPage kind="confirmation" /> },
      { path: 'auth/reset-password', element: <ResetPasswordPage /> },
      {
        element: <ProtectedRoute />,
        children: [{ path: 'dashboard', element: <DashboardPage /> }],
      },
    ],
  },
]);
