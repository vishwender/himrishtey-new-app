// Pure helpers for SearchScreen. No React here, so they are unit-tested
// directly. Option lists come from options/registration (see optionsApi).
import { castesFor } from '../auth/signup/signupForm';
import { heightInches } from '../profile/edit/editProfileForm';

export const MODES = [
  { id: 'quick', label: 'Quick' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'profile', label: 'Profile ID' },
];

export const MIN_AGE = 18;
export const MAX_AGE = 70;

// '' means "Any": the filter is not sent. Locations are names; the ids
// are only used to load the next list.
export const INITIAL_FILTERS = {
  age_from: '',
  age_to: '',
  religion: '',
  cast: '',
  marital_status: '',
  height_from: '',
  height_to: '',
  mother_tongue: '',
  manglik: '',
  country_living_in: '',
  country_id: null,
  state_living_in: '',
  state_id: null,
  city_living_in: '',
  education: '',
  occupation: '',
  employed_in: '',
  annual_income: '',
  is_smoking: '',
  is_drinking: '',
};

// Filters Quick search sends (the API accepts only these there).
const QUICK_FIELDS = [
  'age_from',
  'age_to',
  'religion',
  'cast',
  'marital_status',
];
// Advanced also sends these. country_id/state_id are never sent.
const ADVANCED_FIELDS = [
  ...QUICK_FIELDS,
  'height_from',
  'height_to',
  'mother_tongue',
  'manglik',
  'country_living_in',
  'state_living_in',
  'city_living_in',
  'education',
  'occupation',
  'employed_in',
  'annual_income',
  'is_smoking',
  'is_drinking',
];

export const YES_NO = ['Yes', 'No'];

// Puts an "Any" choice (value '': no filter, not sent) before a list of
// strings or {value, label}. Not Edit Profile's withAny, which adds the
// stored value 'Any'.
export function withNoFilter(options = []) {
  return [{ value: '', label: 'Any' }, ...options];
}

export function ageOptions() {
  const ages = [];
  for (let age = MIN_AGE; age <= MAX_AGE; age += 1) {
    ages.push(String(age));
  }
  return ages;
}

// Castes for the chosen religion (all castes when none is chosen).
export function casteOptions(castes, religion) {
  return castesFor(castes, religion || undefined);
}

// Request params for a mode: only that mode's fields, without "Any" values.
// Values are sent unchanged (stored strings may have stray spaces).
export function searchParams(mode, filters) {
  const fields = mode === 'quick' ? QUICK_FIELDS : ADVANCED_FIELDS;
  return Object.fromEntries(
    fields
      .filter(field => String(filters[field] ?? '').trim() !== '')
      .map(field => [field, filters[field]]),
  );
}

// Field errors ({} when the search can run). Quick search needs at least
// one filter; ranges must not be reversed. Heights are feet.inches ("5.10"
// is 5 ft 10 in), so they are compared in inches.
export function validateSearch(mode, filters) {
  const errors = {};
  const params = searchParams(mode, filters);
  if (mode === 'quick' && Object.keys(params).length === 0) {
    errors.form = 'Choose at least one filter.';
  }
  if (
    params.age_from &&
    params.age_to &&
    Number(params.age_from) > Number(params.age_to)
  ) {
    errors.age_to = 'Must be at least the minimum age.';
  }
  if (
    params.height_from &&
    params.height_to &&
    heightInches(params.height_from) > heightInches(params.height_to)
  ) {
    errors.height_to = 'Must be at least the minimum height.';
  }
  return errors;
}

export function validateProfileId(value) {
  return String(value || '').trim() ? '' : 'Enter a profile ID.';
}
