// Pure helpers for MyProfileScreen (the signed-in member's own profile).
// No React here, so they are unit-tested directly.
import { placeName } from '../home/discoverFeed';
import { membershipDate } from '../membership/membershipFeed';
import { display, profileLocation } from './memberProfile';

export { profileLocation };

// "5 ft 7 in" from the stored `5.7` (feet.inches), "5 ft" from `5`, or the
// value as it is when it is in another form.
export function heightLabel(value) {
  const text = display(value);
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match || text === '0') {
    return text === '0' ? '' : text;
  }
  const inches = Number(match[2] || 0);
  return inches ? `${match[1]} ft ${inches} in` : `${match[1]} ft`;
}

function inchesLabel(inches) {
  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
}

// Partner heights come in several stored forms: "5 ft 7 in", slider
// positions 1–28 (1 = 4 ft 6 in … 28 = 6 ft 9 in; saved by the website and
// by the API, as its DOUBLE columns cannot keep 5.10 apart from 5.1) and
// feet.inches like `5.7`. Alone, whole numbers 1–28 are always positions, as the
// backend's HeightFormatter reads them (so a stored 5 is 4 ft 10 in); a member's two heights are
// read together with partnerHeightPair.
export function partnerHeightLabel(value) {
  const text = display(value);
  if (!text || text === '0') {
    return '';
  }
  const words = /^(\d+)\s*ft\s*(\d+)\s*in$/i.exec(text);
  if (words) {
    return inchesLabel(Number(words[1]) * 12 + Number(words[2]));
  }
  if (/^\d+$/.test(text) && Number(text) >= 1 && Number(text) <= 28) {
    return inchesLabel(53 + Number(text));
  }
  const decimal = /^(\d+)\.(\d+)$/.exec(text);
  return decimal
    ? inchesLabel(Number(decimal[1]) * 12 + Number(decimal[2]))
    : text;
}

// Inches of a partner height in any stored form, or null.
export function partnerHeightInches(value) {
  const match = /^(\d+) ft (\d+) in$/.exec(partnerHeightLabel(value));
  return match ? Number(match[1]) * 12 + Number(match[2]) : null;
}

// A member's two partner heights read together, as one alone can be
// ambiguous: [{value, label}, {value, label}], `value` as stored.
// - Slider positions never have decimals, so beside `5.6` a whole 4–7 is
//   feet: `5.6` to `6` is 5 ft 6 in to 6 ft 0 in, not to 4 ft 11 in. (Two
//   whole numbers, such as `5` to `6`, stay slider positions.)
// - The DOUBLE columns store 5.10 as `5.1`, so an upper height of `5.1`
//   below the lower one (`5.5` to `5.1`) is 5 ft 10 in.
// - Heights still the wrong way round are swapped.
export function partnerHeightPair(from, to) {
  const isDecimal = text => /^\d+\.\d+$/.test(text);
  const read = (value, other) => {
    const text = display(value);
    return /^[4-7]$/.test(text) && isDecimal(display(other))
      ? `${text} ft 0 in`
      : partnerHeightLabel(text);
  };
  const low = { value: display(from), label: read(from, to) };
  const high = { value: display(to), label: read(to, from) };
  const lowInches = partnerHeightInches(low.label);
  const highInches = partnerHeightInches(high.label);
  if (lowInches === null || highInches === null || lowInches <= highInches) {
    return [low, high];
  }
  if (/^\d+\.1$/.test(high.value) && lowInches <= highInches + 9) {
    return [low, { ...high, label: inchesLabel(highInches + 9) }];
  }
  return [high, low];
}

// "From – To", either side alone, or ''.
function range(from, to, suffix = '') {
  const a = display(from);
  const b = display(to);
  if (a && b) {
    return `${a} – ${b}${suffix}`;
  }
  if (a) {
    return `From ${a}${suffix}`;
  }
  return b ? `Up to ${b}${suffix}` : '';
}

const pad = part => String(part).padStart(2, '0');

// "9 Jan 1994" from `1994-01-09` or `1994-1-9`; anything that is not a real
// date as it is.
function birthDateLabel(text) {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  const label = match
    ? membershipDate(`${match[1]}-${pad(match[2])}-${pad(match[3])}`)
    : 'Unavailable';
  return label === 'Unavailable' ? text : label;
}

// "10:30 PM" from `22:30:00`, `10:30 PM` or `10:30:00 PM`, "9:05 AM" from
// `9:5:0`; anything that is not a real time as it is.
function birthTimeLabel(value) {
  const text = display(value);
  const match = /^(\d{1,2}):(\d{1,2})(?::\d{1,2})?(?:\s*(AM|PM))?$/i.exec(text);
  if (!match) {
    return text;
  }
  const hour = Number(match[1]);
  const period = match[3]?.toUpperCase();
  const validHour = period ? hour >= 1 && hour <= 12 : hour <= 23;
  if (!validHour || Number(match[2]) > 59) {
    return text;
  }
  return `${hour % 12 || 12}:${pad(match[2])} ${
    period || (hour >= 12 ? 'PM' : 'AM')
  }`;
}

// Birth date ("9 Jan 1994") and time ("10:00 AM") from `birth_date_time`,
// whose stored forms vary.
export function birthParts(value) {
  const text = display(value);
  const [date = '', ...rest] = text.split(/[ T]/);
  return {
    date: birthDateLabel(date),
    time: birthTimeLabel(rest.join(' ')),
  };
}

// The old app's ten sections, in order. Rows without a value are dropped;
// sections are all kept (an empty one says "Not added yet."). `edit` names
// the old app's edit form for the section, for when those screens exist.
export function myProfileSections(member, age) {
  const m = member || {};
  const birth = birthParts(m.birth_date_time);
  const sections = [
    {
      key: 'about',
      title: 'About Me',
      edit: 'EditLifestyle',
      description: m.about_me,
      rows: [],
    },
    {
      key: 'personal',
      title: 'Personal Details',
      edit: 'EditPersonal',
      rows: [
        ['Age', age ? `${age} years` : ''],
        ['Height', heightLabel(m.height)],
        ['Marital status', m.marital_status],
        ['Mother tongue', m.mother_tongue],
      ],
    },
    {
      key: 'religion',
      title: 'Religion & Community',
      edit: 'EditReligion',
      rows: [
        ['Religion', m.religion],
        ['Caste', m.cast],
        ['Sub-caste', m.sub_cast],
        ['Gotra', m.gotra],
      ],
    },
    {
      key: 'astro',
      title: 'Astro & Kundli Details',
      edit: 'EditPersonal',
      rows: [
        ['Date of birth', birth.date],
        ['Time of birth', birthTimeLabel(m.birth_time) || birth.time],
        ['Place of birth', m.birth_place],
        ['Manglik', m.manglik],
        ['Horoscope needed', m.horoscope_needed],
      ],
    },
    {
      key: 'career',
      title: 'Education & Career',
      edit: 'EditEducationCareer',
      rows: [
        ['Education', m.education],
        ['Other qualifications', m.any_other_qualifications],
        ['Employed in', m.employed_in],
        ['Annual income', m.annual_income],
        ['Occupation', m.occupation],
        ['Designation', m.designation],
        ['Organization', m.organization_name],
        ['Job location', m.job_location],
      ],
    },
    {
      key: 'location',
      title: 'Location',
      edit: 'EditLocation',
      rows: [
        ['City', placeName(m.city_living_in)],
        ['State', placeName(m.state_living_in)],
        ['Country', placeName(m.country_living_in)],
        ['Native place', m.native_place],
      ],
    },
    {
      key: 'family',
      title: 'Family Details',
      edit: 'EditFamily',
      description: m.about_family,
      rows: [
        ['Family type', m.family_type],
        ['Family status', m.family_status],
        ["Father's occupation", m.father_occupation],
        ["Mother's occupation", m.mother_occupation],
        ['Brothers', m.no_of_brothers],
        ['Married brothers', m.married_brothers],
        ['Sisters', m.no_of_sisters],
        ['Married sisters', m.married_sisters],
      ],
    },
    {
      key: 'lifestyle',
      title: 'Lifestyle',
      edit: 'EditLifestyle',
      rows: [
        ['Diet', m.diet],
        ['Smoking', m.is_smoking],
        ['Drinking', m.is_drinking],
        ['Hobbies', m.hobbies],
      ],
    },
    {
      key: 'partner',
      title: 'Partner Preferences',
      edit: 'EditPartnerPreferences',
      description: m.about_my_partner,
      rows: [
        ['Looking for', m.looking_for],
        ['Age', range(m.partner_age_from, m.partner_age_to, ' years')],
        [
          'Height',
          range(
            ...partnerHeightPair(
              m.partner_height_from,
              m.partner_height_to,
            ).map(height => height.label),
          ),
        ],
        ['Religion', m.partner_religion],
        ['Mother tongue', m.partner_mothertongue],
        ['Manglik', m.is_partner_manglik],
        ['Education', m.partner_education],
        ['Caste', m.partner_cast],
        ['Country', m.partner_country],
        ['State', m.partner_state],
        ['City', m.partner_city],
        ['Occupation', m.partner_occupation],
        [
          'Annual income',
          range(m.partner_annual_income_from, m.partner_annual_income_to),
        ],
        ['Diet', m.partner_diet],
        ['Smoking', m.is_partner_smoking],
        ['Drinking', m.is_partner_drinking],
      ],
    },
    {
      key: 'contact',
      title: 'Contact Details',
      edit: 'EditBasic',
      rows: [
        ['Mobile number', m.mobile_number],
        ['Email', m.email],
        ['Alternate number', m.alternate_number],
        ['WhatsApp number', m.whatsapp_number],
      ],
    },
  ];
  return sections.map(section => ({
    ...section,
    description: display(section.description),
    rows: section.rows
      .map(([label, value]) => ({ label, value: display(value) }))
      .filter(row => row.value),
  }));
}
