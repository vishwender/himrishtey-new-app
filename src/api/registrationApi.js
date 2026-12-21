import api from './client';

// Registration has 5 API steps. Step 1 creates the member and returns a
// registration_token that steps 2-5 must send. Registration does not log
// the member in: they log in normally afterwards.

// payload: {profile_created_for, full_name, email, mobile_number, gender,
// birth_date_time: 'YYYY-MM-DD', password}.
// Returns {member: {id, profile_id, ...}, registration_token, next_step}.
// 422: validation, or an account with this email / mobile already exists.
export async function registerAccount(payload) {
  const response = await api.post('auth/register', payload);
  return response.data.data;
}

// Step 5: profile photo. photo: {uri, type, fileName} from the image picker.
// The server accepts jpg, jpeg, png or webp up to 5 MB. Without a photo,
// the step just completes registration.
export async function submitRegistrationPhoto(memberId, token, photo) {
  // Not an empty FormData: Android refuses to send a multipart body with no
  // parts, which looks like a network error.
  if (!photo) {
    return submitRegistrationStep(5, memberId, token, {});
  }
  const body = new FormData();
  body.append('photo', {
    uri: photo.uri,
    type: photo.type || 'image/jpeg',
    name: photo.fileName || `photo-${Date.now()}.jpg`,
  });
  const response = await api.post(`auth/register/step-5/${memberId}`, body, {
    headers: {
      'X-Registration-Token': token,
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data.data;
}

// step 2: {birth_time: 'hh:mm AM', height, country_living_in, state_living_in, city_living_in}
// step 3: {education, employed_in, occupation, annual_income}
// step 4: {marital_status, mother_tongue, religion, cast, manglik, horoscope_needed}
// 403 REGISTRATION_TOKEN_INVALID: the token expired (2 hours); start again.
export async function submitRegistrationStep(step, memberId, token, payload) {
  const response = await api.post(
    `auth/register/step-${step}/${memberId}`,
    payload,
    { headers: { 'X-Registration-Token': token } },
  );
  return response.data.data;
}
