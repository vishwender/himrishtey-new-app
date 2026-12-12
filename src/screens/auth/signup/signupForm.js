// Form state, payload building and client-side checks for sign-up.
// The server validates again; these only catch obvious mistakes early.

export const MIN_AGE = 18;
export const MAX_AGE = 75;
// Same as the API's min:6 for member passwords.
export const MIN_PASSWORD_LENGTH = 6;

export const initialForm = {
  // Step 1: account
  profile_created_for: '',
  full_name: '',
  gender: '',
  dob_day: '',
  dob_month: '',
  dob_year: '',
  mobile_number: '',
  email: '',
  password: '',
  password_confirmation: '',
  // Checked in the app only; the API has no field for it.
  terms_accepted: false,
  // Step 2: birth time, height, location
  birth_hour: '',
  birth_minute: '',
  birth_period: '',
  height: '',
  country_id: null,
  country_living_in: '',
  state_id: null,
  state_living_in: '',
  city_living_in: '',
  // Step 3: education and career
  education: '',
  employed_in: '',
  occupation: '',
  annual_income: '',
  // Step 4: family and religion
  marital_status: '',
  mother_tongue: '',
  religion: '',
  cast: '',
  manglik: '',
  horoscope_needed: '',
};

const pad = n => String(n).padStart(2, '0');

// Date of birth limits for the date picker: from 1 January of the year
// MAX_AGE years ago up to exactly MIN_AGE years ago (so the person is at
// least MIN_AGE). The picker opens DEFAULT_PICK_AGE years back when empty.
const DEFAULT_PICK_AGE = 25;
export function dobLimits(today = new Date()) {
  const yearsAgo = n =>
    new Date(today.getFullYear() - n, today.getMonth(), today.getDate());
  return {
    minimumDate: new Date(today.getFullYear() - MAX_AGE, 0, 1),
    maximumDate: yearsAgo(MIN_AGE),
    defaultDate: yearsAgo(DEFAULT_PICK_AGE),
  };
}

// The form keeps the date as dob_year / dob_month / dob_day; the picker
// works with 'YYYY-MM-DD'.
export function dobValue(form) {
  return form.dob_year && form.dob_month && form.dob_day ? birthDate(form) : '';
}

export function dobParts(value) {
  const [dob_year = '', dob_month = '', dob_day = ''] = value
    ? value.split('-')
    : [];
  return { dob_year, dob_month, dob_day };
}

export const HOURS = Array.from({ length: 12 }, (_, i) => pad(i + 1));
export const MINUTES = Array.from({ length: 12 }, (_, i) => pad(i * 5));
export const PERIODS = ['AM', 'PM'];

export function birthDate(form) {
  return `${form.dob_year}-${form.dob_month}-${form.dob_day}`;
}

// The API expects 'hh:mm AM'.
export function birthTime(form) {
  return `${form.birth_hour}:${form.birth_minute} ${form.birth_period}`;
}

function isRealDate(year, month, day) {
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return (
    date.getFullYear() === Number(year) &&
    date.getMonth() === Number(month) - 1 &&
    date.getDate() === Number(day)
  );
}

export function ageOn(form, today = new Date()) {
  const y = Number(form.dob_year);
  const m = Number(form.dob_month);
  const d = Number(form.dob_day);
  let age = today.getFullYear() - y;
  if (
    today.getMonth() + 1 < m ||
    (today.getMonth() + 1 === m && today.getDate() < d)
  ) {
    age -= 1;
  }
  return age;
}

const required = (form, errors, fields) => {
  fields.forEach(([key, message]) => {
    if (!String(form[key] ?? '').trim()) {
      errors[key] = message;
    }
  });
};

// Returns {field: message}; empty when the step is valid.
export function validateStep(step, form, today = new Date()) {
  const errors = {};

  if (step === 1) {
    required(form, errors, [
      ['profile_created_for', 'Choose who this profile is for.'],
      ['full_name', 'Enter the full name.'],
      ['gender', 'Choose a gender.'],
    ]);
    if (!form.dob_day || !form.dob_month || !form.dob_year) {
      errors.dob = 'Choose the date of birth.';
    } else if (!isRealDate(form.dob_year, form.dob_month, form.dob_day)) {
      errors.dob = 'That date does not exist.';
    } else if (ageOn(form, today) < MIN_AGE) {
      errors.dob = `The person must be at least ${MIN_AGE} years old.`;
    }
    if (!/^[6-9]\d{9}$/.test(form.mobile_number)) {
      errors.mobile_number = 'Enter a valid 10-digit mobile number.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (form.password.length < MIN_PASSWORD_LENGTH) {
      errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    } else if (form.password !== form.password_confirmation) {
      errors.password_confirmation = 'Passwords do not match.';
    }
    if (!form.terms_accepted) {
      errors.terms_accepted =
        'Please accept the Terms and Conditions to continue.';
    }
  }

  if (step === 2) {
    if (!form.birth_hour || !form.birth_minute || !form.birth_period) {
      errors.birth_time = 'Choose the time of birth.';
    }
    required(form, errors, [
      ['height', 'Choose a height.'],
      ['country_living_in', 'Choose a country.'],
      ['state_living_in', 'Choose or enter a state.'],
      ['city_living_in', 'Choose or enter a city.'],
    ]);
  }

  if (step === 3) {
    required(form, errors, [
      ['education', 'Choose an education.'],
      ['employed_in', 'Choose where you work.'],
      ['occupation', 'Choose an occupation.'],
      ['annual_income', 'Choose an annual income.'],
    ]);
  }

  if (step === 4) {
    required(form, errors, [
      ['marital_status', 'Choose a marital status.'],
      ['mother_tongue', 'Choose a mother tongue.'],
      ['religion', 'Choose a religion.'],
      ['cast', 'Choose a caste.'],
      ['manglik', 'Choose an option.'],
      ['horoscope_needed', 'Choose an option.'],
    ]);
  }

  return errors;
}

// What each API step receives.
export function stepPayload(step, form) {
  switch (step) {
    case 1:
      return {
        profile_created_for: form.profile_created_for,
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        mobile_number: form.mobile_number,
        gender: form.gender,
        birth_date_time: birthDate(form),
        password: form.password,
      };
    case 2:
      return {
        birth_time: birthTime(form),
        height: form.height,
        country_living_in: form.country_living_in,
        state_living_in: form.state_living_in.trim(),
        city_living_in: form.city_living_in.trim(),
      };
    case 3:
      return {
        education: form.education,
        employed_in: form.employed_in,
        occupation: form.occupation,
        annual_income: form.annual_income,
      };
    case 4:
      return {
        marital_status: form.marital_status,
        mother_tongue: form.mother_tongue,
        religion: form.religion,
        cast: form.cast,
        manglik: form.manglik,
        horoscope_needed: form.horoscope_needed,
      };
    default:
      return {};
  }
}

// The marital statuses a member can have: the admin list without its
// "Any", which is there for partner preferences. Used by sign-up, Edit
// Personal and Search.
export function ownMaritalStatuses(list = []) {
  return (list || []).filter(
    item =>
      String(typeof item === 'object' && item ? item.value : item)
        .trim()
        .toLowerCase() !== 'any',
  );
}

// Castes for the chosen religion; all castes if none are linked to it.
export function castesFor(castes = [], religion) {
  const names = list => [...new Set(list.map(c => c.name))];
  const matching = castes.filter(c => c.religion === religion);
  return names(matching.length ? matching : castes);
}
