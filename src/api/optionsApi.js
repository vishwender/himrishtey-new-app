import api from './client';

// Dropdown options managed by admin on the website, per brand.
// Values are the exact strings stored on members; send them back unchanged.

// Returns {profile_created_for: [{value, label}], genders, heights: [{value, label}],
// religions, castes: [{name, religion}], marital_statuses, mother_tongues,
// educations, employed_in, occupations, annual_incomes, manglik,
// horoscope_needed, countries: [{id, name}]}.
export async function getRegistrationOptions() {
  const response = await api.get('options/registration');
  return response.data.data;
}

// Returns [{id, name}].
export async function getStates(countryId) {
  const response = await api.get('options/states', {
    params: { country_id: countryId },
  });
  return response.data.data.states;
}

// Returns [{id, name}]; can be empty for small states.
export async function getCities(stateId) {
  const response = await api.get('options/cities', {
    params: { state_id: stateId },
  });
  return response.data.data.cities;
}
