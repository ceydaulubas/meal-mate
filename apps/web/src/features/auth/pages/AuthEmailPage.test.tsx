import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithQueryClient } from '@/test/render';
import { requestPasswordReset, resendConfirmation } from '../api/auth-api';
import { AuthEmailPage } from './AuthEmailPage';

vi.mock('../api/auth-api', () => ({ requestPasswordReset: vi.fn(), resendConfirmation: vi.fn() }));
beforeEach(() => {
  vi.resetAllMocks();
});
function renderPage(kind: 'confirmation' | 'recovery') {
  return renderWithQueryClient(
    <MemoryRouter>
      <AuthEmailPage kind={kind} />
    </MemoryRouter>,
  );
}

describe('auth email requests', () => {
  it('validates email before sending a recovery request', async () => {
    renderPage('recovery');
    await userEvent.click(screen.getByRole('button', { name: 'Send link' }));
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(requestPasswordReset).not.toHaveBeenCalled();
  });
  it.each(['confirmation', 'recovery'] as const)(
    'shows neutral %s feedback and disables repeated requests',
    async (kind) => {
      const method = kind === 'recovery' ? requestPasswordReset : resendConfirmation;
      vi.mocked(method).mockResolvedValue(undefined);
      const user = userEvent.setup();
      renderPage(kind);
      await user.type(screen.getByLabelText('Email'), 'Alice@Example.com');
      await user.click(screen.getByRole('button', { name: 'Send link' }));
      expect(await screen.findByRole('status')).toHaveTextContent(
        kind === 'recovery' ? 'If an eligible account exists' : 'If confirmation is needed',
      );
      expect(method).toHaveBeenCalledWith('alice@example.com');
      expect(screen.getByRole('button', { name: /Try again in/ })).toBeDisabled();
    },
  );
  it('shows a useful rate-limit error without claiming a message was sent', async () => {
    vi.mocked(resendConfirmation).mockRejectedValue({ code: 'over_email_send_rate_limit' });
    const user = userEvent.setup();
    renderPage('confirmation');
    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.click(screen.getByRole('button', { name: 'Send link' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
