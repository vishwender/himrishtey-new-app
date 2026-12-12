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
