// Pure helpers for Edit Profile and its forms. No React here, so they are
// unit-tested directly.
import {
  HOURS,
  MIN_AGE,
  MINUTES,
  PERIODS,
  castesFor,
} from '../../auth/signup/signupForm';
import { heightLabel } from '../myProfile';
import { display } from '../memberProfile';

// The Edit Profile hub's rows, in the old app's order. `route` is the form
// to open; rows without one say "Coming soon" until their form is built.
export const EDIT_SECTIONS = [
  {
    key: 'basic',
    icon: 'user',
    title: 'Basic Details',
    subtitle: 'Name and contact information',
    route: 'EditBasic',
  },
  {
    key: 'personal',
    icon: 'calendar',
    title: 'Personal Details',
    subtitle: 'Birth details, height and marital status',
    route: 'EditPersonal',
  },
  {
    key: 'religion',
    icon: 'sparkles',
    title: 'Religion & Community',
    subtitle: 'Religion, caste and mother tongue',
    route: 'EditReligion',
  },
  {
    key: 'career',
    icon: 'education',
    title: 'Education & Career',
    subtitle: 'Qualifications, occupation and income',
    route: 'EditEducationCareer',
  },
  {
    key: 'location',
    icon: 'location',
    title: 'Location',
    subtitle: 'Country, state, city and native place',
  },
  {
    key: 'family',
    icon: 'family',
    title: 'Family Details',
    subtitle: 'Parents and family background',
  },
  {
    key: 'lifestyle',
    icon: 'leaf',
    title: 'Lifestyle & About Me',
    subtitle: 'Diet, habits and introduction',
  },
  {
    key: 'partner',
    icon: 'heart',
    title: 'Partner Preferences',
    subtitle: 'Your preferences for a partner',
  },
];

// Whether a form screen exists yet (My Profile's pencils use this).
export function isEditReady(route) {
  return Boolean(route) && EDIT_SECTIONS.some(s => s.route === route);
}

// Laravel's {field: [messages]} as {field: first message}.
export function firstFieldErrors(fieldErrors) {
  return Object.fromEntries(
    Object.entries(fieldErrors || {}).map(([key, value]) => [
      key,
      String([].concat(value)[0] ?? ''),
    ]),
  );
}

// A value picked from an API list exactly as stored ('' when blank):
// list values may hold stray spaces and must go back unchanged (see
// optionsApi), so they are never trimmed.
export function stored(value) {
  return display(value) ? String(value) : '';
}

// Only the changed fields, empty as null. Text fields are compared and sent
// trimmed; list fields exactly as they are. {} means nothing changed.
export function changedFields(form, original, { text = [], lists = [] }) {
  const payload = {};
  for (const key of text) {
    if (form[key].trim() !== original[key].trim()) {
      payload[key] = form[key].trim() || null;
    }
  }
  for (const key of lists) {
    if (form[key] !== original[key]) {
      payload[key] = form[key] || null;
    }
  }
  return payload;
}

const MOBILE = /^[6-9]\d{9}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BASIC_FIELDS = [
  'full_name',
  'email',
  'mobile_number',
  'alternate_number',
  'whatsapp_number',
];

// Basic Details form values from the profile (all strings).
export function basicForm(member) {
  return Object.fromEntries(
    BASIC_FIELDS.map(key => [key, display(member?.[key])]),
  );
}

// A field is checked only when the member changed it, so legacy stored
// values (other number formats) can be saved back unchanged.
function changed(form, original, key) {
  return form[key].trim() !== (original?.[key] ?? '').trim();
}

export function validateBasic(form, original) {
  const errors = {};
  if (!form.full_name.trim()) {
    errors.full_name = 'Enter your full name.';
  }
  if (changed(form, original, 'email') && !EMAIL.test(form.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (
    changed(form, original, 'mobile_number') &&
    !MOBILE.test(form.mobile_number.trim())
  ) {
    errors.mobile_number = 'Enter a valid 10-digit mobile number.';
  }
  for (const key of ['alternate_number', 'whatsapp_number']) {
    const value = form[key].trim();
    if (value && changed(form, original, key) && !MOBILE.test(value)) {
      errors[key] = 'Enter a valid 10-digit mobile number, or leave it empty.';
    }
  }
  return errors;
}

// What PUT profile/basic receives. Email and mobile are required by the
// API when sent, so they are sent only when changed (as the old app did);
// the optional numbers are cleared with null.
export function basicPayload(form, original) {
  const payload = {
    full_name: form.full_name.trim(),
    alternate_number: form.alternate_number.trim() || null,
    whatsapp_number: form.whatsapp_number.trim() || null,
  };
  for (const key of ['email', 'mobile_number']) {
    if (changed(form, original, key)) {
      payload[key] = form[key].trim();
    }
  }
  return payload;
}

// ---- Personal Details ----

// Blood groups are medical facts, not admin-managed brand data, and the API
// has no list for them, so this one list lives in the app (as in the old app).
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const pad = n => String(n).padStart(2, '0');

// Stored birth_date_time comes as 'YYYY-MM-DD hh:mm AM' or
// 'YYYY-MM-DD HH:mm:ss' (or a bare date): {date, hour, minute, period},
// with the time in 12-hour form ('' parts when missing).
export function parseBirth(value) {
  const text = display(value);
  const match =
    /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{1,2}):(\d{2})(?::\d{2})?(?:\s*(AM|PM))?)?/i.exec(
      text,
    );
  if (!match) {
    return { date: '', hour: '', minute: '', period: '' };
  }
  const [, date, h, minute, ampm] = match;
  if (h === undefined) {
    return { date, hour: '', minute: '', period: '' };
  }
  let hour = Number(h);
  let period = ampm ? ampm.toUpperCase() : '';
  if (!period) {
    if (hour > 23) {
      return { date, hour: '', minute: '', period: '' };
    }
    period = hour >= 12 ? 'PM' : 'AM';
    hour = hour % 12 || 12;
  }
  if (hour < 1 || hour > 12) {
    return { date, hour: '', minute: '', period: '' };
  }
  return { date, hour: pad(hour), minute, period };
}

// Personal Details form values from the profile (all strings).
export function personalForm(member) {
  const birth = parseBirth(member?.birth_date_time);
  const childCount = display(member?.no_of_child);
  return {
    gender: display(member?.gender),
    birth_date: birth.date,
    birth_hour: birth.hour,
    birth_minute: birth.minute,
    birth_period: birth.period,
    birth_place: display(member?.birth_place),
    height: stored(member?.height),
    marital_status: stored(member?.marital_status),
    no_of_child: childCount,
    blood_group: stored(member?.blood_group),
  };
}

// The list plus `current` when it is not in it, so a stored value that
// is no longer offered is kept. Works with strings or {value, label}.
export function withCurrent(options = [], current, label = current) {
  const values = options.map(o => (typeof o === 'string' ? o : o.value));
  if (!current || values.includes(current)) {
    return options;
  }
  const extra =
    typeof options[0] === 'object' ? { value: current, label } : current;
  return [...options, extra];
}

export function heightChoices(heights, current) {
  return withCurrent(heights, current, heightLabel(current));
}

export function minuteChoices(current) {
  return withCurrent(MINUTES, current).slice().sort();
}

export { HOURS, PERIODS };

// Children can be set for every status except Never Married (and none).
export function childrenEditable(maritalStatus) {
  return Boolean(maritalStatus) && maritalStatus !== 'Never Married';
}

// Choosing Never Married sets the children to 0, as in the old app.
export function withMaritalStatus(form, maritalStatus) {
  return {
    ...form,
    marital_status: maritalStatus,
    ...(maritalStatus === 'Never Married' ? { no_of_child: '0' } : {}),
  };
}

function birthDateTime(form) {
  const time = [form.birth_hour, form.birth_minute, form.birth_period];
  if (!form.birth_date || time.some(part => !part)) {
    return '';
  }
  return `${form.birth_date} ${form.birth_hour}:${form.birth_minute} ${form.birth_period}`;
}

function ageOnDate(date, today) {
  const [y, m, d] = date.split('-').map(Number);
  let age = today.getFullYear() - y;
  if (
    today.getMonth() + 1 < m ||
    (today.getMonth() + 1 === m && today.getDate() < d)
  ) {
    age -= 1;
  }
  return age;
}

const BIRTH_KEYS = ['birth_date', 'birth_hour', 'birth_minute', 'birth_period'];
const PERSONAL_LISTS = ['height', 'marital_status', 'blood_group'];

function birthChanged(form, original) {
  return BIRTH_KEYS.some(key => form[key] !== original[key]);
}

// Checks only what changed. Error keys: birth_date_time (the date),
// birth_time (the three time dropdowns) and no_of_child.
export function validatePersonal(form, original, today = new Date()) {
  const errors = {};
  if (birthChanged(form, original)) {
    if (!form.birth_date) {
      errors.birth_date_time = 'Choose your date of birth.';
    } else if (ageOnDate(form.birth_date, today) < MIN_AGE) {
      errors.birth_date_time = `You must be at least ${MIN_AGE} years old.`;
    }
    if (!form.birth_hour || !form.birth_minute || !form.birth_period) {
      errors.birth_time = 'Choose the full time of birth.';
    }
  }
  const children = form.no_of_child.trim();
  if (children !== original.no_of_child.trim() && children) {
    const count = Number(children);
    if (!/^\d+$/.test(children) || count > 20) {
      errors.no_of_child = 'Enter a number from 0 to 20.';
    }
  }
  return errors;
}

// What PUT profile/personal receives: only the changed fields (empty is
// sent as null); the birth date and time go together as
// 'YYYY-MM-DD hh:mm AM'. {} means nothing changed.
export function personalPayload(form, original) {
  const payload = {};
  if (birthChanged(form, original)) {
    payload.birth_date_time = birthDateTime(form);
  }
  Object.assign(
    payload,
    changedFields(form, original, {
      text: ['birth_place'],
      lists: PERSONAL_LISTS,
    }),
  );
  const children = form.no_of_child.trim();
  if (children !== original.no_of_child.trim()) {
    payload.no_of_child = children === '' ? null : Number(children);
  }
  return payload;
}

// ---- Religion & Community ----

const RELIGION_TEXT = ['sub_cast', 'gotra'];
const RELIGION_LISTS = ['religion', 'mother_tongue', 'cast', 'manglik'];

// Religion & Community form values from the profile (all strings).
export function religionForm(member) {
  return Object.fromEntries([
    ...RELIGION_TEXT.map(key => [key, display(member?.[key])]),
    ...RELIGION_LISTS.map(key => [key, stored(member?.[key])]),
  ]);
}

// Castes offered for the chosen religion (sign-up's castesFor), plus the
// stored caste while the stored religion is still chosen.
export function casteChoices(castes, religion, original) {
  const list = castesFor(castes, religion);
  return religion === original.religion
    ? withCurrent(list, original.cast)
    : list;
}

// A new religion keeps the caste only if that religion offers it.
export function withReligion(form, religion, castes, original) {
  const offered = casteChoices(castes, religion, original);
  return {
    ...form,
    religion,
    cast: offered.includes(form.cast) ? form.cast : '',
  };
}

// What PUT profile/religion receives: only the changed fields, empty as
// null, list values exactly as stored. {} means nothing changed. Nothing needs checking in the app: every
// field is optional, lists come from the API and text is capped at 100.
export function religionPayload(form, original) {
  return changedFields(form, original, {
    text: RELIGION_TEXT,
    lists: RELIGION_LISTS,
  });
}

// ---- Education & Career ----

const CAREER_TEXT = [
  'any_other_qualifications',
  'about_my_education',
  'designation',
  'organization_name',
  'job_location',
  'about_my_career',
];
const CAREER_LISTS = [
  'education',
  'employed_in',
  'occupation',
  'annual_income',
];

// Education & Career form values from the profile (all strings).
export function careerForm(member) {
  return Object.fromEntries([
    ...CAREER_TEXT.map(key => [key, display(member?.[key])]),
    ...CAREER_LISTS.map(key => [key, stored(member?.[key])]),
  ]);
}

// What PUT profile/education-career receives: only the changed fields,
// empty as null, list values exactly as stored. {} means nothing changed. Every field is optional and
// capped by the inputs, so nothing is checked in the app.
export function careerPayload(form, original) {
  return changedFields(form, original, {
    text: CAREER_TEXT,
    lists: CAREER_LISTS,
  });
}
