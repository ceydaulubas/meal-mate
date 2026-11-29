import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const createClient = vi.hoisted(() => vi.fn(() => ({ auth: {} })));
vi.mock('@supabase/supabase-js', () => ({ createClient }));
beforeEach(() => {
  vi.resetModules();
  createClient.mockClear();
});
afterEach(() => vi.unstubAllEnvs());
it('creates one persistent PKCE client and lets the SDK exchange callback codes', async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54331');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'public-test-key');
  const { getSupabaseClient } = await import('./client');
  expect(getSupabaseClient()).toBe(getSupabaseClient());
  expect(createClient).toHaveBeenCalledOnce();
  expect(createClient).toHaveBeenCalledWith('http://127.0.0.1:54331', 'public-test-key', {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  });
});
