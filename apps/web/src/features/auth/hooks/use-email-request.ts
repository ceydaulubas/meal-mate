import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { resendConfirmation } from '../api/auth-api';

export function useEmailRequest(initialCooldown = 0) {
  const [remaining, setRemaining] = useState(initialCooldown);
  const mutation = useMutation({
    mutationFn: resendConfirmation,
    // This is a UI convenience; Supabase must enforce the real rate limit.
    onSettled: () => setRemaining(60),
  });
  useEffect(() => {
    if (remaining === 0) return;
    const timer = window.setTimeout(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);
  return { mutation, remaining, disabled: mutation.isPending || remaining > 0 };
}
