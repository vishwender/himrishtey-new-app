// Pure helpers for Edit Profile and its forms. No React here, so they are
// unit-tested directly.
import {
  HOURS,
  MIN_AGE,
  MINUTES,
  PERIODS,
  castesFor,
} from '../../auth/signup/signupForm';
import {
  heightLabel,
  partnerHeightInches,
  partnerHeightLabel,
  partnerHeightPair,
} from '../myProfile';
import { display } from '../memberProfile';

// The Edit Profile hub's rows: My Photos, then the forms in the old app's
// order. `route` is the screen to open; rows without one say "Coming soon" until their form is built.
export const EDIT_SECTIONS = [
  {
    key: 'photos',
    icon: 'camera',
    title: 'My Photos',
    subtitle: 'Profile photo and gallery',
    route: 'MyPhotos',
  },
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

// Every field the profile completion counts, as [label, EDIT_SECTIONS key
// of the form that edits it]. The completion has its own 9 sections
// (Basic Info, Astro, …), which do not line up with these forms: the API's
// profile_completion_sections lists the missing fields, and this places
// each under the form where the member can fill it.
const COMPLETION_FIELDS = {
  photo: ['Profile photo', 'photos'],
  profile_created_for: ['Profile created for', 'basic'],
  mobile_number: ['Mobile number', 'basic'],
  email: ['Email', 'basic'],
  birth_date_time: ['Date of birth', 'personal'],
  height: ['Height', 'personal'],
  marital_status: ['Marital status', 'personal'],
  birth_place: ['Place of birth', 'personal'],
  religion: ['Religion', 'religion'],
  cast: ['Caste', 'religion'],
  manglik: ['Manglik', 'religion'],
  sub_cast: ['Sub-caste', 'religion'],
  gotra: ['Gotra', 'religion'],
  about_my_education: ['About my education', 'career'],
  education: ['Education', 'career'],
  any_other_qualifications: ['Other qualifications', 'career'],
  employed_in: ['Employed in', 'career'],
  organization_name: ['Organization', 'career'],
  job_location: ['Job location', 'career'],
  occupation: ['Occupation', 'career'],
  annual_income: ['Annual income', 'career'],
  country_living_in: ['Country', 'location'],
  state_living_in: ['State', 'location'],
  city_living_in: ['City', 'location'],
  native_place: ['Native place', 'location'],
  about_family: ['About my family', 'family'],
  family_status: ['Family status', 'family'],
  father_name: ["Father's name", 'family'],
  father_occupation: ["Father's occupation", 'family'],
  mother_name: ["Mother's name", 'family'],
  mother_occupation: ["Mother's occupation", 'family'],
  no_of_brothers: ['Brothers', 'family'],
  married_brothers: ['Married brothers', 'family'],
  no_of_sisters: ['Sisters', 'family'],
  married_sisters: ['Married sisters', 'family'],
  about_me: ['About me', 'lifestyle'],
  diet: ['Diet', 'lifestyle'],
  is_smoking: ['Smoking', 'lifestyle'],
  is_drinking: ['Drinking', 'lifestyle'],
  any_disability: ['Disability', 'lifestyle'],
  disability_detail: ['Disability details', 'lifestyle'],
  looking_for: ['Looking for', 'partner'],
  partner_age_from: ['Age', 'partner'],
  partner_age_to: ['Age', 'partner'],
  partner_height_from: ['Height', 'partner'],
  partner_height_to: ['Height', 'partner'],
  partner_religion: ['Religion', 'partner'],
  partner_cast: ['Caste', 'partner'],
  partner_mothertongue: ['Mother tongue', 'partner'],
  partner_country: ['Country', 'partner'],
  partner_state: ['State', 'partner'],
  partner_city: ['City', 'partner'],
  partner_education: ['Education', 'partner'],
  partner_occupation: ['Occupation', 'partner'],
  partner_annual_income_from: ['Annual income', 'partner'],
  partner_annual_income_to: ['Annual income', 'partner'],
  is_partner_smoking: ['Smoking', 'partner'],
  is_partner_drinking: ['Drinking', 'partner'],
  partner_diet: ['Diet', 'partner'],
  is_partner_manglik: ['Manglik', 'partner'],
  about_my_partner: ['About my partner', 'partner'],
};

// "about_my_career" -> "About my career", for a field the app does not know.
const fieldLabel = key =>
  String(key)
    .replace(/_/g, ' ')
    .replace(/^./, c => c.toUpperCase());

// The profile's missing completion fields as labels, by EDIT_SECTIONS key
// ({career: ['About my education'], …}); fields this app does not know go
// under `other`. Each label once, in the API's order. {} when nothing is
// missing or the API sent no sections.
export function missingByForm(member) {
  const result = {};
  const sections = Array.isArray(member?.profile_completion_sections)
    ? member.profile_completion_sections
    : [];
  for (const section of sections) {
    for (const field of section?.missing || []) {
      const [label, form] = COMPLETION_FIELDS[field] || [
        fieldLabel(field),
        'other',
      ];
      result[form] = result[form] || [];
      if (!result[form].includes(label)) {
        result[form].push(label);
      }
    }
  }
  return result;
}

// Fields a form edits that the completion does not count, as [label,
// EDIT_SECTIONS key]: the hub mentions them while empty, without them
// being needed for 100%.
const OPTIONAL_FIELDS = {
  designation: ['Designation', 'career'],
  about_my_career: ['About my career', 'career'],
};

// The profile's empty optional fields as labels, by EDIT_SECTIONS key
// ({career: ['Designation', 'About my career']}). A field the profile does
// not send is left out (its value is unknown).
export function optionalByForm(member) {
  const result = {};
  for (const [field, [label, form]] of Object.entries(OPTIONAL_FIELDS)) {
    if (!member || !(field in member)) {
      continue;
    }
    if (String(member[field] ?? '').trim() === '') {
      result[form] = [...(result[form] || []), label];
    }
  }
  return result;
}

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

// Basic Details form values from the profile (all strings). Profile
// created for is a list value: kept exactly as stored.
export function basicForm(member) {
  return {
    ...Object.fromEntries(
      BASIC_FIELDS.map(key => [key, display(member?.[key])]),
    ),
    profile_created_for: stored(member?.profile_created_for),
  };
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
// API when sent, so they are sent only when changed (as the old app did).
// The optional numbers are also sent only when changed: some backends store
// them in NOT NULL columns, so an unchanged empty number sent as null fails
// the whole save. A number the member cleared is sent as null.
export function basicPayload(form, original) {
  const payload = { full_name: form.full_name.trim() };
  for (const key of ['email', 'mobile_number']) {
    if (changed(form, original, key)) {
      payload[key] = form[key].trim();
    }
  }
  for (const key of ['alternate_number', 'whatsapp_number']) {
    if (changed(form, original, key)) {
      payload[key] = form[key].trim() || null;
    }
  }
  // A list value: compared and sent exactly as picked.
  if (form.profile_created_for !== original?.profile_created_for) {
    payload.profile_created_for = form.profile_created_for || null;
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

const LIFESTYLE_TEXT = ['about_me'];
const LIFESTYLE_LISTS = ['diet', 'is_drinking', 'is_smoking'];

// Stored answers that mean "no disability" (members typed these in the old
// free-text field). Only 'No' itself is written by this form.
const NO_DISABILITY = /^(no|none|nil|na|n\/a|nothing|no disability)\.?$/i;

// any_disability holds 'No' or the description itself (as the admin panel
// saves it). The form shows it as has_disability ('No' or 'Yes') plus a
// description; a stored bare 'Yes' has no description yet.
function disabilityParts(value) {
  const text = display(value);
  if (!text) {
    return { has_disability: '', any_disability: '' };
  }
  if (NO_DISABILITY.test(text)) {
    return { has_disability: 'No', any_disability: '' };
  }
  return {
    has_disability: 'Yes',
    any_disability: /^yes$/i.test(text) ? '' : text,
  };
}

// What any_disability should hold for these form values.
function disabilityValue(form) {
  if (form.has_disability === 'No') {
    return 'No';
  }
  return form.has_disability === 'Yes' ? form.any_disability.trim() : '';
}

// Lifestyle form values from the profile (all strings).
export function lifestyleForm(member) {
  return {
    ...Object.fromEntries([
      ...LIFESTYLE_TEXT.map(key => [key, display(member?.[key])]),
      ...LIFESTYLE_LISTS.map(key => [key, stored(member?.[key])]),
    ]),
    ...disabilityParts(member?.any_disability),
  };
}

// With Yes, the disability needs a description: a bare 'Yes' would leave
// the profile's Lifestyle section incomplete.
export function validateLifestyle(form, original) {
  if (
    form.has_disability === 'Yes' &&
    (form.has_disability !== original.has_disability ||
      disabilityValue(form) !== disabilityValue(original)) &&
    (!form.any_disability.trim() ||
      /^(yes|no)$/i.test(form.any_disability.trim()))
  ) {
    return { any_disability: 'Describe the disability, or choose No.' };
  }
  return {};
}

// What PUT profile/lifestyle receives: only the changed fields, empty as
// null. {} means nothing changed. Disability is compared as the value it
// would store, so a legacy 'None' shown as No is not rewritten unless the
// member changes it.
export function lifestylePayload(form, original) {
  const payload = changedFields(form, original, {
    text: LIFESTYLE_TEXT,
    lists: LIFESTYLE_LISTS,
  });
  const disability = disabilityValue(form);
  if (disability !== disabilityValue(original)) {
    payload.any_disability = disability || null;
  }
  return payload;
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

// The list with 'Any' first. Some admin lists already include it (the
// marital statuses last, educations in the middle): that entry is moved to
// the front, its stored value unchanged.
export function withAny(options = []) {
  const own = options.filter(o => same(valueOf(o), ANY));
  if (!own.length) {
    return [ANY, ...options];
  }
  return [...own, ...options.filter(o => !same(valueOf(o), ANY))];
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

// Inches of a feet.inches height ('5.10' -> 70, '5' -> 60), or null.
export function heightInches(value) {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value).trim());
  return match ? Number(match[1]) * 12 + Number(match[2] || 0) : null;
}

// A stored partner height as a heights-list value when one matches;
// '' when blank or 0; otherwise kept as stored.
export function partnerHeightValue(value, heights = []) {
  const text = display(value);
  if (!text || text === '0') {
    return '';
  }
  const inches = partnerHeightInches(text);
  const match = heights.find(h => heightInches(valueOf(h)) === inches);
  return match ? valueOf(match) : text;
}

// The API saves partner heights as slider positions, which run from
// 4 ft 6 in to 6 ft 9 in, so only those heights are offered.
const PARTNER_HEIGHT_INCHES = { min: 54, max: 81 };

// Heights a partner range can hold, plus the current one when it is not
// among them: a taller height of the list (7 ft), or a stored one the list
// lacks, labelled like My Profile.
export function partnerHeightChoices(heights = [], current) {
  const offered = heights.filter(h => {
    const inches = heightInches(valueOf(h));
    return (
      inches !== null &&
      inches >= PARTNER_HEIGHT_INCHES.min &&
      inches <= PARTNER_HEIGHT_INCHES.max
    );
  });
  const listed = heights.some(h => valueOf(h) === current);
  return withCurrent(
    offered,
    current,
    listed ? heightLabel(current) : partnerHeightLabel(current),
  );
}

// Inches of a form height: a heights-list value is feet.inches ('5' is
// 5 ft); anything else is a kept stored value ('5' is slider position 5).
function formHeightInches(value, heights = []) {
  return heights.some(h => valueOf(h) === value)
    ? heightInches(value)
    : partnerHeightInches(value);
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
  // Both ends read together; one the list lacks is kept as stored.
  const [heightFrom, heightTo] = partnerHeightPair(
    member?.partner_height_from,
    member?.partner_height_to,
  ).map(({ value, label }) => {
    const inches = partnerHeightInches(label);
    const match = (options.heights || []).find(
      h => inches !== null && heightInches(valueOf(h)) === inches,
    );
    return match ? valueOf(match) : partnerHeightValue(value);
  });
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
    partner_height_from: heightFrom,
    partner_height_to: heightTo,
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

function rangeOrder(kind, from, to, incomes, heights) {
  if (kind === 'age') {
    return /^\d+$/.test(from) && /^\d+$/.test(to)
      ? Number(from) - Number(to)
      : 0;
  }
  if (kind === 'height') {
    const a = formHeightInches(from, heights);
    const b = formHeightInches(to, heights);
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
  const heights = options.heights || [];
  for (const [from, to, kind] of PARTNER_RANGES) {
    if (
      rangeChanged(form, original, from, to) &&
      form[from] &&
      form[to] &&
      rangeOrder(kind, form[from], form[to], incomes, heights) > 0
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
