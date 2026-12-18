// Pure helpers for SearchScreen. No React here, so they are unit-tested
// directly. Option lists come from options/registration (see optionsApi).
import { castesFor } from '../auth/signup/signupForm';
import {
  FAMILY_STATUSES,
  FAMILY_TYPES,
  heightInches,
} from '../profile/edit/editProfileForm';

// Family filters use Edit Family's fixed lists: the API has no lists for
// them, and these are the values members have stored.
export { FAMILY_STATUSES, FAMILY_TYPES };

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
  job_location: '',
  education: '',
  occupation: '',
  employed_in: '',
  annual_income_from: '',
  annual_income_to: '',
  family_type: '',
  family_status: '',
  is_smoking: '',
  is_drinking: '',
};

// Typed by the member (the rest are picked from lists).
export const JOB_LOCATION_MAX = 255;

// Filters Quick search sends (the API accepts only these there).
const QUICK_FIELDS = [
  'age_from',
  'age_to',
  'religion',
  'cast',
  'marital_status',
];
// Advanced also sends these. country_id/state_id are never sent. Annual
// income is a range of the admin income list (the API finds the values
// between the two ends in the list's order); job location is a partial
// match on what members typed.
const ADVANCED_FIELDS = [
  ...QUICK_FIELDS,
  'height_from',
  'height_to',
  'mother_tongue',
  'manglik',
  'country_living_in',
  'state_living_in',
  'city_living_in',
  'job_location',
  'education',
  'occupation',
  'employed_in',
  'annual_income_from',
  'annual_income_to',
  'family_type',
  'family_status',
  'is_smoking',
  'is_drinking',
];
// Typed fields are sent trimmed; list values are sent unchanged.
const TYPED_FIELDS = new Set(['job_location']);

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
// List values are sent unchanged (stored strings may have stray spaces);
// typed ones (job location) trimmed.
export function searchParams(mode, filters) {
  const fields = mode === 'quick' ? QUICK_FIELDS : ADVANCED_FIELDS;
  return Object.fromEntries(
    fields
      .filter(field => String(filters[field] ?? '').trim() !== '')
      .map(field => [
        field,
        TYPED_FIELDS.has(field) ? String(filters[field]).trim() : filters[field],
      ]),
  );
}

// Field errors ({} when the search can run). Quick search needs at least
// one filter; ranges must not be reversed. Heights are feet.inches ("5.10"
// is 5 ft 10 in), so they are compared in inches; incomes by their place
// in `incomes` (options/registration's annual_incomes, in list order).
export function validateSearch(mode, filters, incomes = []) {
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
  const incomeFrom = incomes.indexOf(params.annual_income_from);
  const incomeTo = incomes.indexOf(params.annual_income_to);
  if (incomeFrom >= 0 && incomeTo >= 0 && incomeFrom > incomeTo) {
    errors.annual_income_to = 'Must be at least the minimum income.';
  }
  return errors;
}

export function validateProfileId(value) {
  return String(value || '').trim() ? '' : 'Enter a profile ID.';
}
