import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { getSupabaseClient } from '@/lib/supabase/client';
import { AuthContext, type AuthContextValue } from './auth-context';
import { getAuthErrorMessage } from '../utils/get-auth-error-message';

function toAuthUser(session: Session | null): AuthContextValue['user'] {
  if (!session) {
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email ?? null,
  };
}

export function AuthProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const completePasswordRecovery = useCallback(() => setIsPasswordRecovery(false), []);

  useEffect(() => {
    let isMounted = true;
    let authEventReceived = false;
    let interactiveAuthEventReceived = false;
    let identity: string | null | undefined;
    const supabase = getSupabaseClient();

    function applySession(nextSession: Session | null) {
      if (!isMounted) {
        return;
      }
      const nextIdentity = nextSession?.user.id ?? null;
      if (identity !== nextIdentity) {
        // Clear before publishing the new identity, including changes from
        // another tab or session expiry. Token refreshes retain the cache.
        queryClient.clear();
        identity = nextIdentity;
        setIsPasswordRecovery(false);
      }
      setSession(nextSession);
      setIsLoading(false);
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventReceived = true;
      if (['SIGNED_IN', 'SIGNED_OUT', 'PASSWORD_RECOVERY'].includes(_event))
        interactiveAuthEventReceived = true;
      applySession(nextSession);
      if (!isMounted) return;
      if (_event === 'PASSWORD_RECOVERY' && nextSession) {
        setIsPasswordRecovery(true);
        setAuthError(null);
      } else if (_event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
        setAuthError(null);
      } else if (_event === 'SIGNED_IN') {
        // The SDK may emit SIGNED_IN after PASSWORD_RECOVERY while completing
        // the same redirect. Keep recovery active until the password is saved.
        setAuthError(null);
      }
    });

    // The SDK handles a PKCE code exactly once during initialize(). Capture its
    // error even if an older valid session exists, instead of treating a failed
    // callback as a successful login. Never exchange the code again in a page.
    void supabase.auth
      .initialize()
      .then(({ error }) => {
        if (isMounted && error && !interactiveAuthEventReceived)
          setAuthError(getAuthErrorMessage(error));
        return supabase.auth.getSession();
      })
      .then(
        ({ data, error }) => {
          if (!authEventReceived) {
            applySession(error ? null : data.session);
          }
        },
        () => {
          if (isMounted && !authEventReceived)
            setAuthError('We could not restore your session. Please try signing in again.');
          if (!authEventReceived) {
            applySession(null);
          }
        },
      );

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: toAuthUser(session),
      isAuthenticated: session !== null,
      isLoading,
      isPasswordRecovery,
      authError,
      completePasswordRecovery,
    }),
    [session, isLoading, isPasswordRecovery, authError, completePasswordRecovery],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
