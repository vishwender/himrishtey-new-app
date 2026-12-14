import api from './client';

// This phone's push token on the backend, so it can send push notifications
// to the signed-in member. Both are safe to repeat.
// Backend: POST devices {token, platform} (a token used by another member
// moves to this one) and DELETE devices/{token} (only this member's own;
// succeeds when already gone). See CLAUDE.md, Push notifications.
export async function registerDevice(token, platform = 'android') {
  await api.post('devices', { token, platform });
}

export async function unregisterDevice(token) {
  await api.delete(`devices/${encodeURIComponent(token)}`);
}
