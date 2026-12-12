// Pure helpers for Edit Profile and its forms. No React here, so they are
// unit-tested directly.
import {
  HOURS,
  MIN_AGE,
  MINUTES,
  PERIODS,
  castesFor,
} from '../../auth/signup/signupForm';
import { heightLabel, partnerHeightLabel } from '../myProfile';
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
    route: 'EditLocation',
  },
  {
    key: 'family',
    icon: 'family',
    title: 'Family Details',
    subtitle: 'Parents and family background',
    route: 'EditFamily',
  },
  {
    key: 'lifestyle',
    icon: 'leaf',
    title: 'Lifestyle & About Me',
    subtitle: 'Diet, habits and introduction',
    route: 'EditLifestyle',
  },
  {
    key: 'partner',
    icon: 'heart',
    title: 'Partner Preferences',
    subtitle: 'Your preferences for a partner',
    route: 'EditPartnerPreferences',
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

// ---- Location ----

// Places are stored as names (no stray spaces in the place tables), so all
// five fields are compared and sent trimmed, like text.
const LOCATION_FIELDS = [
  'country_living_in',
  'state_living_in',
  'city_living_in',
  'address_living_in',
  'native_place',
];

// Location form values from the profile (all strings).
export function locationForm(member) {
  return Object.fromEntries(
    LOCATION_FIELDS.map(key => [key, display(member?.[key])]),
  );
}

// The id of the place called `name` in [{id, name}] (case and spaces
// ignored), or null: the stored names are matched to the API's lists to
// load the states of a country and the cities of a state.
export function placeId(places, name) {
  const wanted = String(name ?? '')
    .trim()
    .toLowerCase();
  if (!wanted) {
    return null;
  }
  const place = (places || []).find(
    p => String(p.name).trim().toLowerCase() === wanted,
  );
  return place?.id ?? null;
}

// The places plus the stored name when the list lacks it, so it is kept.
// An empty or missing list is left as it is (the field is typed then).
export function placesWithCurrent(places, current) {
  if (!places?.length || !current || placeId(places, current) !== null) {
    return places;
  }
  return [...places, { id: null, name: current }];
}

// A new country clears the state and city; a new state clears the city.
export function withCountry(form, country) {
  return {
    ...form,
    country_living_in: country,
    state_living_in: '',
    city_living_in: '',
  };
}

export function withState(form, state) {
  return { ...form, state_living_in: state, city_living_in: '' };
}

// What PUT profile/location receives: only the changed fields, empty as
// null. {} means nothing changed. Every field is optional and capped by the
// inputs, so nothing is checked in the app.
export function locationPayload(form, original) {
  return changedFields(form, original, { text: LOCATION_FIELDS });
}

// ---- Family ----

// The API has no lists for these, so they are fixed here (like blood
// groups), from the values members have stored; a stored value outside
// them is kept with withCurrent.
export const FAMILY_TYPES = ['Nuclear', 'Joint'];
export const FAMILY_STATUSES = [
  'Rich',
  'Upper Middle Class',
  'Middle Class',
  'Lower Middle Class',
  'Poor Family',
];

// Sibling counts the API accepts: whole numbers 0-20.
export const SIBLING_COUNTS = Array.from({ length: 21 }, (_, i) => String(i));

// [total, married] pairs.
export const SIBLINGS = [
  ['no_of_brothers', 'married_brothers', 'brothers'],
  ['no_of_sisters', 'married_sisters', 'sisters'],
];

const FAMILY_TEXT = [
  'father_name',
  'father_occupation',
  'mother_name',
  'mother_occupation',
  'family_income',
  'about_family',
];
const FAMILY_LISTS = ['family_type', 'family_status'];
const FAMILY_COUNTS = SIBLINGS.flatMap(([total, married]) => [total, married]);

const isCount = value => /^\d+$/.test(value) && Number(value) <= 20;

// Family form values from the profile (all strings). Counts may hold
// legacy values ('5+', '-1'), kept as they are until changed.
export function familyForm(member) {
  return Object.fromEntries([
    ...FAMILY_TEXT.map(key => [key, display(member?.[key])]),
    ...FAMILY_LISTS.map(key => [key, stored(member?.[key])]),
    ...FAMILY_COUNTS.map(key => [key, display(member?.[key])]),
  ]);
}

// Married choices: 0 up to the total when the total is a count.
export function marriedChoices(total, current) {
  const list = isCount(total)
    ? SIBLING_COUNTS.slice(0, Number(total) + 1)
    : SIBLING_COUNTS;
  return withCurrent(list, current);
}

// A new total lowers a married count above it to the total.
export function withSiblingTotal(form, totalKey, value) {
  const [, marriedKey] = SIBLINGS.find(([total]) => total === totalKey);
  const married = form[marriedKey];
  const tooMany =
    isCount(value) && isCount(married) && Number(married) > Number(value);
  return {
    ...form,
    [totalKey]: value,
    ...(tooMany ? { [marriedKey]: value } : {}),
  };
}

// Checks only the sibling pairs the member changed: counts must be 0-20
// and married no more than the total.
export function validateFamily(form, original) {
  const errors = {};
  for (const [totalKey, marriedKey, name] of SIBLINGS) {
    const total = form[totalKey].trim();
    const married = form[marriedKey].trim();
    const totalChanged = total !== original[totalKey].trim();
    const marriedChanged = married !== original[marriedKey].trim();
    if (totalChanged && total && !isCount(total)) {
      errors[totalKey] = 'Choose a number from 0 to 20.';
    }
    if (marriedChanged && married && !isCount(married)) {
      errors[marriedKey] = 'Choose a number from 0 to 20.';
    } else if (
      (totalChanged || marriedChanged) &&
      isCount(total) &&
      isCount(married) &&
      Number(married) > Number(total)
    ) {
      errors[marriedKey] = `Cannot be more than the number of ${name}.`;
    }
  }
  return errors;
}

// What PUT profile/family receives: only the changed fields, empty as
// null, counts as numbers. {} means nothing changed.
export function familyPayload(form, original) {
  const payload = changedFields(form, original, {
    text: FAMILY_TEXT,
    lists: FAMILY_LISTS,
  });
  for (const key of FAMILY_COUNTS) {
    const value = form[key].trim();
    if (value !== original[key].trim()) {
      payload[key] = value === '' ? null : Number(value);
    }
  }
  return payload;
}

// ---- Lifestyle & About Me ----

// The API has no diet list, so it is fixed here (like family type), from
// the values members have stored; other stored spellings ('Pure Veg',
// 'Veg & NonVeg') are kept with withCurrent.
export const DIETS = ['Veg', 'Non Veg', 'Veg & Non-Veg'];

// Drinking and smoking: the API accepts only these.
export const YES_NO = ['Yes', 'No'];

const LIFESTYLE_TEXT = ['about_me', 'any_disability'];
const LIFESTYLE_LISTS = ['diet', 'is_drinking', 'is_smoking'];

// Lifestyle form values from the profile (all strings).
export function lifestyleForm(member) {
  return Object.fromEntries([
    ...LIFESTYLE_TEXT.map(key => [key, display(member?.[key])]),
    ...LIFESTYLE_LISTS.map(key => [key, stored(member?.[key])]),
  ]);
}

// What PUT profile/lifestyle receives: only the changed fields, empty as
// null. {} means nothing changed. Choices come from fixed lists and text
// is capped by the inputs, so nothing is checked in the app.
export function lifestylePayload(form, original) {
  return changedFields(form, original, {
    text: LIFESTYLE_TEXT,
    lists: LIFESTYLE_LISTS,
  });
}

// ---- Partner Preferences ----

export const ANY = 'Any';

// Fields holding several values, stored comma-separated ('Hindu,Sikh').
export const PARTNER_MULTI = [
  'looking_for',
  'partner_religion',
  'partner_cast',
  'partner_mothertongue',
  'partner_education',
  'partner_occupation',
];
// One choice each, from a short list.
const PARTNER_CHOICES = [
  'is_partner_manglik',
  'horoscope_needed',
  'partner_diet',
  'is_partner_smoking',
  'is_partner_drinking',
];
// Places are names, trimmed like text (as in Location).
const PARTNER_TEXT = [
  'partner_country',
  'partner_state',
  'partner_city',
  'about_my_partner',
];
// [from, to, kind] pairs.
export const PARTNER_RANGES = [
  ['partner_age_from', 'partner_age_to', 'age'],
  ['partner_height_from', 'partner_height_to', 'height'],
  ['partner_annual_income_from', 'partner_annual_income_to', 'income'],
];

// Ages offered: 18-70, as in the old app (the API allows 18-100).
export const PARTNER_AGES = Array.from({ length: 53 }, (_, i) =>
  String(i + 18),
);

const valueOf = option => (typeof option === 'string' ? option : option.value);
const same = (a, b) =>
  String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

// The list with 'Any' first, unless it already has it.
export function withAny(options = []) {
  return options.some(o => same(valueOf(o), ANY)) ? options : [ANY, ...options];
}

// A stored comma list as the list's exact values (case and spaces
// ignored); items not in the list are kept, trimmed. Blanks and the old
// placeholder 'Select Option' are dropped.
export function pickedValues(value, options = []) {
  const values = options.map(valueOf);
  const items = display(value)
    .split(',')
    .map(item => item.trim())
    .filter(item => item && !/^select option$/i.test(item))
    .map(item => values.find(v => same(v, item)) ?? item);
  return [...new Set(items)];
}

// The options plus picked values they lack, so those stay visible.
export function multiChoices(options = [], picked = []) {
  const values = options.map(valueOf);
  return [...options, ...picked.filter(v => !values.includes(v))];
}

// Castes of the picked religions (all castes when none, or none match),
// with Any; picked castes are kept by multiChoices.
export function partnerCasteChoices(castes = [], religions = []) {
  const chosen = religions.filter(r => !same(r, ANY));
  const matching = castes.filter(c => chosen.includes(c.religion));
  const list = (chosen.length && matching.length ? matching : castes).map(
    c => c.name,
  );
  return withAny([...new Set(list)]);
}

// Inches of a heights-list value ('5.10' -> 70, '5' -> 60), or null.
function optionInches(value) {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value).trim());
  return match ? Number(match[1]) * 12 + Number(match[2] || 0) : null;
}

// Inches of a stored partner height in any of its forms, or null.
export function partnerHeightInches(value) {
  const match = /^(\d+) ft (\d+) in$/.exec(partnerHeightLabel(value));
  return match ? Number(match[1]) * 12 + Number(match[2]) : null;
}

// A stored partner height as a heights-list value when one matches;
// '' when blank or 0; otherwise kept as stored.
export function partnerHeightValue(value, heights = []) {
  const text = display(value);
  if (!text || text === '0') {
    return '';
  }
  const inches = partnerHeightInches(text);
  const match = heights.find(h => optionInches(valueOf(h)) === inches);
  return match ? valueOf(match) : text;
}

// Heights with a stored one the list lacks, labelled like My Profile.
export function partnerHeightChoices(heights = [], current) {
  return withCurrent(heights, current, partnerHeightLabel(current));
}

// A stored age as a whole number ('18.0' -> '18'); '' when blank or 0.
function partnerAgeValue(value) {
  const text = display(value);
  if (!text || Number(text) === 0) {
    return '';
  }
  return /^\d+(\.0+)?$/.test(text) ? String(Number(text)) : text;
}

// Partner Preferences form values from the profile and the option lists:
// multi fields as arrays, the rest as strings.
export function partnerForm(member, options = {}) {
  const lists = {
    looking_for: options.marital_statuses,
    partner_religion: options.religions,
    partner_cast: (options.castes || []).map(c => c.name),
    partner_mothertongue: options.mother_tongues,
    partner_education: options.educations,
    partner_occupation: options.employed_in,
  };
  const single = (key, list) =>
    pickedValues(member?.[key], list)[0] ?? display(member?.[key]);
  return {
    ...Object.fromEntries(
      PARTNER_MULTI.map(key => [
        key,
        pickedValues(member?.[key], withAny(lists[key] || [])),
      ]),
    ),
    ...Object.fromEntries(
      PARTNER_CHOICES.map(key => [key, stored(member?.[key])]),
    ),
    ...Object.fromEntries(
      PARTNER_TEXT.map(key => [key, display(member?.[key])]),
    ),
    partner_age_from: partnerAgeValue(member?.partner_age_from),
    partner_age_to: partnerAgeValue(member?.partner_age_to),
    partner_height_from: partnerHeightValue(
      member?.partner_height_from,
      options.heights,
    ),
    partner_height_to: partnerHeightValue(
      member?.partner_height_to,
      options.heights,
    ),
    partner_annual_income_from: single(
      'partner_annual_income_from',
      options.annual_incomes,
    ),
    partner_annual_income_to: single(
      'partner_annual_income_to',
      options.annual_incomes,
    ),
  };
}

// A new country clears the state and city; a new state clears the city.
export function withPartnerCountry(form, country) {
  return {
    ...form,
    partner_country: country,
    partner_state: '',
    partner_city: '',
  };
}

export function withPartnerState(form, state) {
  return { ...form, partner_state: state, partner_city: '' };
}

function rangeOrder(kind, from, to, incomes) {
  if (kind === 'age') {
    return /^\d+$/.test(from) && /^\d+$/.test(to)
      ? Number(from) - Number(to)
      : 0;
  }
  if (kind === 'height') {
    const a = partnerHeightInches(from);
    const b = partnerHeightInches(to);
    return a !== null && b !== null ? a - b : 0;
  }
  const a = incomes.indexOf(from);
  const b = incomes.indexOf(to);
  return a >= 0 && b >= 0 ? a - b : 0;
}

function rangeChanged(form, original, from, to) {
  return form[from] !== original[from] || form[to] !== original[to];
}

// Checks only the ranges the member changed: From must not be above To.
// Errors go on the To field.
export function validatePartner(form, original, options = {}) {
  const errors = {};
  const incomes = options.annual_incomes || [];
  for (const [from, to, kind] of PARTNER_RANGES) {
    if (
      rangeChanged(form, original, from, to) &&
      form[from] &&
      form[to] &&
      rangeOrder(kind, form[from], form[to], incomes) > 0
    ) {
      errors[to] = `Must not be below the minimum ${kind}.`;
    }
  }
  return errors;
}

// What PUT profile/partner-preferences receives: only the changed fields,
// empty as null; multi fields joined with ','; a changed range sends both
// ends (the API checks the pair), ages as numbers. {} means nothing changed.
export function partnerPayload(form, original) {
  const payload = changedFields(form, original, {
    text: PARTNER_TEXT,
    lists: PARTNER_CHOICES,
  });
  for (const key of PARTNER_MULTI) {
    const joined = form[key].join(',');
    if (joined !== original[key].join(',')) {
      payload[key] = joined || null;
    }
  }
  for (const [from, to, kind] of PARTNER_RANGES) {
    if (rangeChanged(form, original, from, to)) {
      for (const key of [from, to]) {
        const value = form[key];
        payload[key] =
          value === ''
            ? null
            : kind === 'age' && /^\d+$/.test(value)
            ? Number(value)
            : value;
      }
    }
  }
  return payload;
}
