import api from './client';

// Whether the signed-in member's account is active (`members.active` is
// 'Yes'), from profile/visibility: the profile response does not send it.
// Returns {active: boolean}.
export async function getAccountStatus() {
  const response = await api.get('profile/visibility');
  const isActive = response.data.data?.is_active;
  if (typeof isActive !== 'boolean') {
    throw new Error('Unable to check your account status.');
  }
  return { active: isActive };
}

// The signed-in member's visibility: {is_hidden, is_active, is_visible,
// hidden_date, profile_hide, ...} (is_visible: active and not hidden).
export async function getProfileVisibility() {
  const response = await api.get('profile/visibility');
  return response.data.data;
}

// Hides (true) or shows (false) the profile until changed again. Returns
// {message, visibility} with the new state.
export async function setProfileHidden(hidden) {
  const response = await api.put('profile/visibility', {
    profile_hide: hidden ? 'Yes' : 'No',
  });
  return { message: response.data.message, visibility: response.data.data };
}

// Changes the signed-in member's password; other sessions stay signed in.
// Takes {current_password, new_password, new_password_confirmation} and
// returns the API's message. A wrong current password is a 422 with a
// message and no field errors.
export async function changePassword(fields) {
  const response = await api.put('change-password', {
    current_password: fields.current_password,
    new_password: fields.new_password,
    new_password_confirmation: fields.new_password_confirmation,
  });
  return response.data.message;
}

// The signed-in member's account deletion requests, newest first:
// [{id, reason, request_by, date, status}] (status 0 pending, 1 approved,
// 2 rejected).
export async function getDeletionRequests() {
  const response = await api.get('profile/delete-request');
  const requests = response.data.data?.requests;
  return Array.isArray(requests) ? requests : [];
}

// Asks staff to delete the account (nothing is deleted straight away).
// Returns the new request. 409 when one is already pending.
export async function requestAccountDeletion(reason) {
  const response = await api.post('profile/delete-request', { reason });
  return response.data.data;
}
