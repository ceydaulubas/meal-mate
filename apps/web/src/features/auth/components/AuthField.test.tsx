import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { AuthField } from './AuthField';

it('shows and hides a password without submitting or clearing it', async () => {
  const submitted = vi.fn();
  function Form() {
    const { register, handleSubmit } = useForm<{ password: string }>();
    return (
      <form onSubmit={handleSubmit(submitted)}>
        <AuthField
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          registration={register('password')}
        />
      </form>
    );
  }
  render(<Form />);
  const user = userEvent.setup();
  const field = screen.getByLabelText('Password');
  await user.type(field, 'Secret12.');
  expect(field).toHaveAttribute('type', 'password');
  await user.click(screen.getByRole('button', { name: 'Show password' }));
  expect(field).toHaveAttribute('type', 'text');
  expect(field).toHaveValue('Secret12.');
  await user.click(screen.getByRole('button', { name: 'Hide password' }));
  expect(field).toHaveAttribute('type', 'password');
  expect(submitted).not.toHaveBeenCalled();
});
