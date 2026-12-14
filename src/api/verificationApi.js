import api from './client';

// Mobile number verification for the signed-in member: an SMS code to the
// registered mobile; a correct code sets member_type to 'Verified'.

// Texts a 4-digit code to the registered mobile. Returns {challenge_id,
// expires_in (seconds), mobile_number (masked)}, or {alreadyVerified: true}
// when the API answers 409 (already verified). 422: no mobile number;
// 503: the SMS could not be sent; 429: more than 5 requests a minute.
export async function requestVerificationOtp() {
  try {
    const response = await api.post('profile/mobile-verification/otp/request');
    return response.data.data;
  } catch (err) {
    if (err?.status === 409) {
      return { alreadyVerified: true };
    }
    throw err;
  }
}

// Checks the code. Returns {profile_id, mobile_number, member_type}. A wrong
// code is a 422 whose error.original.response.data.attempts_remaining says
// what is left; an expired or used-up challenge is a 422 without it.
export async function verifyMobileOtp(challengeId, otp) {
  const response = await api.post('profile/mobile-verification/otp/verify', {
    challenge_id: challengeId,
    otp,
  });
  return response.data.data;
}
