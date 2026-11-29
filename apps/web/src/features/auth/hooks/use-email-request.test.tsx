import { act, renderHook } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { createTestQueryClient } from '@/test/render';
import { useEmailRequest } from './use-email-request';

vi.mock('../api/auth-api', () => ({ resendConfirmation: vi.fn(), requestPasswordReset: vi.fn() }));
afterEach(() => vi.useRealTimers());
it('enables resend after the countdown and cancels the timer on unmount', () => {
  vi.useFakeTimers();
  const client = createTestQueryClient();
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result, unmount } = renderHook(() => useEmailRequest('confirmation', 2), { wrapper });
  expect(result.current.disabled).toBe(true);
  act(() => vi.advanceTimersByTime(1000));
  expect(result.current.remaining).toBe(1);
  act(() => vi.advanceTimersByTime(1000));
  expect(result.current.disabled).toBe(false);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
