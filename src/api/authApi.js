import api from './client';

// TODO: Align with the new API contract once it is finalised.
// The old app used POST /auth/login with {login, password} and
// GET the member profile to restore a session.

export async function login(identifier, password) {
  const response = await api.post('auth/login', {
    login: identifier.trim(),
    password,
  });
  // Expected: {token, member}. Adjust to the new response shape.
  return response.data;
}

export async function getCurrentMember() {
  const response = await api.get('member/profile');
  return response.data;
}
