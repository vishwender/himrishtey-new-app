// Pure helpers for MyProfileScreen (the signed-in member's own profile).
// No React here, so they are unit-tested directly.
import { memberAge } from '../home/discoverFeed';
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

// Partner heights come in several stored forms (as in the old app):
// "5 ft 7 in", whole feet (4–7), the website's slider positions 1–28
// (from 4 ft 6 in) and feet.inches like `5.7`.
export function partnerHeightLabel(value) {
  const text = display(value);
  if (!text || text === '0') {
    return '';
  }
  const words = /^(\d+)\s*ft\s*(\d+)\s*in$/i.exec(text);
  if (words) {
    return inchesLabel(Number(words[1]) * 12 + Number(words[2]));
  }
  if (/^[4-7](?:\.0)?$/.test(text)) {
    return inchesLabel(Number(text) * 12);
  }
  if (/^\d+$/.test(text) && Number(text) >= 1 && Number(text) <= 28) {
    return inchesLabel(53 + Number(text));
  }
  const decimal = /^(\d+)\.(\d+)$/.exec(text);
  return decimal
    ? inchesLabel(Number(decimal[1]) * 12 + Number(decimal[2]))
    : text;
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

// Birth date (YYYY-MM-DD) and time (the rest) from `birth_date_time`.
export function birthParts(value) {
  const text = display(value);
  const [date = '', ...rest] = text.split(/[ T]/);
  return { date, time: rest.join(' ').trim() };
}

// Age from the date part of `birth_date_time` alone: the time after it is
// stored in forms Date cannot read ("10:30 AM"), which made memberAge give up.
export function profileAge(member, today = new Date()) {
  return memberAge(
    {
      age: member?.age,
      birth_date_time: birthParts(member?.birth_date_time).date,
    },
    today,
  );
}

// Height, Education and Profession pills for the summary card, when set.
export function summaryStats(member) {
  const m = member || {};
  return [
    ['Height', heightLabel(m.height)],
    ['Education', display(m.education)],
    ['Profession', display(m.occupation)],
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => ({ label, value }));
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
        ['Marital Status', m.marital_status],
        ['Mother Tongue', m.mother_tongue],
      ],
    },
    {
      key: 'religion',
      title: 'Religion & Community',
      edit: 'EditReligion',
      rows: [
        ['Religion', m.religion],
        ['Caste', m.cast],
        ['Sub Caste', m.sub_cast],
        ['Gotra', m.gotra],
      ],
    },
    {
      key: 'astro',
      title: 'Astro & Kundli Details',
      edit: 'EditPersonal',
      rows: [
        ['Date of Birth', birth.date],
        ['Time of Birth', display(m.birth_time) || birth.time],
        ['Place of Birth', m.birth_place],
        ['Manglik', m.manglik],
        ['Horoscope Needed', m.horoscope_needed],
      ],
    },
    {
      key: 'career',
      title: 'Education & Career',
      edit: 'EditEducationCareer',
      rows: [
        ['Education', m.education],
        ['Other Qualifications', m.any_other_qualifications],
        ['Employed In', m.employed_in],
        ['Annual Income', m.annual_income],
        ['Occupation', m.occupation],
        ['Designation', m.designation],
        ['Organization', m.organization_name],
        ['Job Location', m.job_location],
      ],
    },
    {
      key: 'location',
      title: 'Location',
      edit: 'EditLocation',
      rows: [
        ['City', m.city_living_in],
        ['State', m.state_living_in],
        ['Country', m.country_living_in],
        ['Native Place', m.native_place],
      ],
    },
    {
      key: 'family',
      title: 'Family Details',
      edit: 'EditFamily',
      description: m.about_family,
      rows: [
        ['Family Type', m.family_type],
        ['Family Status', m.family_status],
        ['Father Occupation', m.father_occupation],
        ['Mother Occupation', m.mother_occupation],
        ['Brothers', m.no_of_brothers],
        ['Married Brothers', m.married_brothers],
        ['Sisters', m.no_of_sisters],
        ['Married Sisters', m.married_sisters],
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
        ['Looking For', m.looking_for],
        ['Age', range(m.partner_age_from, m.partner_age_to, ' years')],
        [
          'Height',
          range(
            partnerHeightLabel(m.partner_height_from),
            partnerHeightLabel(m.partner_height_to),
          ),
        ],
        ['Religion', m.partner_religion],
        ['Mother Tongue', m.partner_mothertongue],
        ['Manglik', m.is_partner_manglik],
        ['Education', m.partner_education],
        ['Caste', m.partner_cast],
        ['Country', m.partner_country],
        ['State', m.partner_state],
        ['City', m.partner_city],
        ['Occupation', m.partner_occupation],
        [
          'Annual Income',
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
        ['Mobile Number', m.mobile_number],
        ['Email', m.email],
        ['Alternate Number', m.alternate_number],
        ['WhatsApp Number', m.whatsapp_number],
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
