// Change Password checks. Pure, unit-tested.
//
// PUT change-password takes current_password, new_password and
// new_password_confirmation (new: at least 6 characters, confirmed). Field
// keys here are the API's, so its field errors land under the same fields.
import { MIN_PASSWORD_LENGTH } from '../auth/signup/signupForm';

export const EMPTY_PASSWORDS = {
  current_password: '',
  new_password: '',
  new_password_confirmation: '',
};

// The screen's own checks, as {field: message}; empty when it may be sent.
// Passwords are compared exactly, never trimmed.
export function validatePasswordChange(form) {
  const errors = {};
  const current = form?.current_password ?? '';
  const next = form?.new_password ?? '';
  const confirmation = form?.new_password_confirmation ?? '';

  if (!current) {
    errors.current_password = 'Enter your current password.';
  }
  if (!next) {
    errors.new_password = 'Enter a new password.';
  } else if (next.length < MIN_PASSWORD_LENGTH) {
    errors.new_password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  } else if (current && next === current) {
    errors.new_password =
      'Your new password must be different from your current one.';
  }
  if (!confirmation) {
    errors.new_password_confirmation = 'Re-enter your new password.';
  } else if (next && confirmation !== next) {
    errors.new_password_confirmation = 'Passwords do not match.';
  }
  return errors;
}
