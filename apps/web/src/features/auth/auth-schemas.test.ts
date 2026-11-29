import {
  signInSchema,
  signUpSchema,
  signUpPasswordSchema,
  resetPasswordSchema,
} from '@meal-mate/contracts';
import { describe, expect, it } from 'vitest';

describe('authentication schemas', () => {
  it.each(['secret12.', 'SECRET12.', 'Secret!!', 'Secret12', 'Aa1.'])(
    'rejects a missing password requirement: %s',
    (password) => {
      expect(signUpPasswordSchema.safeParse(password).success).toBe(false);
    },
  );
  it.each(['Secret1.', 'Secret1*', 'Secret1,'])(
    'accepts the agreed 8-character policy: %s',
    (password) => {
      expect(signUpPasswordSchema.safeParse(password).success).toBe(true);
    },
  );
  it('enforces the bcrypt byte limit for non-ASCII passwords', () => {
    expect(signUpPasswordSchema.safeParse('Aa1!' + 'é'.repeat(34)).success).toBe(true);
    expect(signUpPasswordSchema.safeParse('Aa1!' + 'é'.repeat(35)).success).toBe(false);
  });
  it('does not apply new signup rules to existing login passwords', () => {
    expect(
      signInSchema.safeParse({ email: 'alice@example.com', password: 'oldpass' }).success,
    ).toBe(true);
  });
  it('requires matching reset passwords', () => {
    expect(
      resetPasswordSchema.safeParse({ password: 'Secret12.', confirmPassword: 'Secret13.' })
        .success,
    ).toBe(false);
  });
  it('rejects empty display names, invalid emails, and short passwords', () => {
    const result = signUpSchema.safeParse({
      displayName: '   ',
      email: 'not-an-email',
      password: 'short',
    });

    expect(result.success).toBe(false);

    if (result.success) {
      return;
    }

    const fields = result.error.issues.map((issue) => issue.path[0]);

    expect(fields).toEqual(expect.arrayContaining(['displayName', 'email', 'password']));
  });

  it('trims valid sign-up values', () => {
    const result = signUpSchema.parse({
      displayName: '  Alice  ',
      email: ' alice@example.com ',
      password: 'Supersecret1!',
    });

    expect(result).toEqual({
      displayName: 'Alice',
      email: 'alice@example.com',
      password: 'Supersecret1!',
    });
  });

  it('requires an email and password to sign in', () => {
    const result = signInSchema.safeParse({ email: '', password: '' });

    expect(result.success).toBe(false);

    if (result.success) {
      return;
    }

    const messages = result.error.issues.map((issue) => issue.message);

    expect(messages).toContain('Enter a valid email address.');
    expect(messages).toContain('Enter your password.');
  });
});
