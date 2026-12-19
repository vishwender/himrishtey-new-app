import api from './client';

// Responses are {success, message, data}.

// identifier may be an email, mobile number or profile ID.
// Returns {token, token_type, application, member}.
// 409: several accounts match, so the member must use their profile ID.
// 403 with code ADULT_ACCESS_REQUIRED: the member is under 18.
export async function login(identifier, password) {
  const response = await api.post('auth/login', {
    login: identifier.trim(),
    password,
  });
  return response.data.data;
}

// Login by OTP, in two steps. identifier is an email, mobile number or
// profile ID; the OTP goes by SMS to the member's registered mobile number
// and is valid for 5 minutes with 5 attempts.

// Returns {challenge_id, expires_in, mobile_number (masked)}.
// 404: no account. 409: several accounts match (use the profile ID).
// 422: no mobile number on the account. 503: the SMS could not be sent.
export async function requestLoginOtp(identifier) {
  const response = await api.post('auth/login/otp/request', {
    login: identifier.trim(),
  });
  return response.data.data;
}

// Returns the same {token, token_type, application, member} as login().
// A wrong OTP is a 422 whose error.original.response.data.attempts_remaining
// says what is left. 403 with code ADULT_ACCESS_REQUIRED: under 18.
export async function verifyLoginOtp(challengeId, otp) {
  const response = await api.post('auth/login/otp/verify', {
    challenge_id: challengeId,
    otp,
  });
  return response.data.data;
}

// Forgot password, in three steps. The OTP goes by SMS to the registered
// mobile number; it is valid for 5 minutes with 5 attempts.

// Returns {challenge_id, expires_in, mobile_number (masked)}.
// 404: no account with this number. 409: several accounts share it.
export async function requestPasswordResetOtp(mobileNumber) {
  const response = await api.post('auth/forgot-password/otp/request', {
    mobile_number: mobileNumber,
  });
  return response.data.data;
}

// Returns {reset_token, expires_in}. A wrong OTP is a 422 whose
// error.original.response.data.attempts_remaining says what is left.
export async function verifyPasswordResetOtp(challengeId, otp) {
  const response = await api.post('auth/forgot-password/otp/verify', {
    challenge_id: challengeId,
    otp,
  });
  return response.data.data;
}

// Returns the server's confirmation message. Signs the member out of
// every device, so they must log in again.
export async function resetPassword(resetToken, password, confirmation) {
  const response = await api.post('auth/forgot-password/reset', {
    reset_token: resetToken,
    password,
    password_confirmation: confirmation,
  });
  return response.data.message;
}

// Ends this session on the server: the token stops working. Other phones
// the member is signed in on stay signed in.
export async function logout() {
  const response = await api.post('auth/logout');
  return response.data.message;
}

export async function getCurrentMember() {
  const response = await api.get('profile');
  return response.data.data.member;
}
