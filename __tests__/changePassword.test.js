import {
  EMPTY_PASSWORDS,
  validatePasswordChange,
} from '../src/screens/account/changePassword';

const form = fields => ({ ...EMPTY_PASSWORDS, ...fields });

test('every field is required', () => {
  expect(validatePasswordChange(EMPTY_PASSWORDS)).toEqual({
    current_password: 'Enter your current password.',
    new_password: 'Enter a new password.',
    new_password_confirmation: 'Re-enter your new password.',
  });
});

test('the new password needs 6 characters', () => {
  expect(
    validatePasswordChange(
      form({
        current_password: 'old',
        new_password: '12345',
        new_password_confirmation: '12345',
      }),
    ),
  ).toEqual({ new_password: 'Use at least 6 characters.' });
});

test('the new password must differ from the current one', () => {
  expect(
    validatePasswordChange(
      form({
        current_password: 'secret1',
        new_password: 'secret1',
        new_password_confirmation: 'secret1',
      }),
    ),
  ).toEqual({
    new_password: 'Your new password must be different from your current one.',
  });
});

test('the confirmation must match exactly (no trimming)', () => {
  expect(
    validatePasswordChange(
      form({
        current_password: 'old',
        new_password: 'secret1',
        new_password_confirmation: 'secret1 ',
      }),
    ),
  ).toEqual({ new_password_confirmation: 'Passwords do not match.' });
});

test('a valid change has no errors', () => {
  expect(
    validatePasswordChange(
      form({
        current_password: 'old',
        new_password: 'secret1',
        new_password_confirmation: 'secret1',
      }),
    ),
  ).toEqual({});
});
