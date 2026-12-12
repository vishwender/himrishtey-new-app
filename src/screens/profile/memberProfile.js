// Pure helpers for MemberProfileScreen. No React here, so they are
// unit-tested directly.
import { brand } from '../../theme';

// Trimmed text, or '' for null, undefined, blank and the strings
// "null"/"undefined" some legacy rows hold.
export function display(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const text = String(value).trim();
  return text === 'null' || text === 'undefined' ? '' : text;
}

// First value that is not blank.
function first(...values) {
  return values.map(display).find(Boolean) || '';
}

export function profileLocation(member) {
  const parts = [
    member?.city_living_in,
    member?.state_living_in,
    member?.country_living_in,
  ]
    .map(display)
    .filter(Boolean);
  return [...new Set(parts)].join(', ');
}

// Detail sections, in screen order, keeping only rows with a value and
// sections with a description or at least one row. The API currently sends
// only basic fields, so About Me, Family, Lifestyle and Partner Preferences
// stay hidden until it sends theirs (Astro shows the birth date). Several names are tried
// for some values, as the old app did.
export function profileSections(member, age) {
  const m = member || {};
  const birthDate = m.birth_date_time
    ? String(m.birth_date_time).split(/[ T]/)[0]
    : '';
  const sections = [
    { title: 'About Me', description: m.about_me, rows: [] },
    {
      title: 'Personal Details',
      rows: [
        ['Age', age ? `${age} years` : ''],
        ['Height', m.height],
        ['Marital Status', m.marital_status],
        ['Mother Tongue', m.mother_tongue],
      ],
    },
    {
      title: 'Religion & Community',
      rows: [
        ['Religion', m.religion],
        ['Caste', m.cast],
        ['Sub Caste', m.sub_cast],
        ['Gotra', m.gotra],
      ],
    },
    {
      title: 'Astro & Kundli Details',
      rows: [
        ['Date of Birth', first(m.date_of_birth, m.dob, birthDate)],
        ['Time of Birth', first(m.time_of_birth, m.birth_time, m.dob_time)],
        [
          'Place of Birth',
          first(m.place_of_birth, m.birth_place, m.birth_city),
        ],
        ['Manglik', first(m.manglik, m.is_manglik)],
      ],
    },
    {
      title: 'Education & Career',
      description: first(m.about_my_career, m.about_my_education),
      rows: [
        ['Education', m.education],
        ['Other Qualifications', m.any_other_qualifications],
        ['Occupation', m.occupation],
        ['Designation', m.designation],
        ['Employed In', m.employed_in],
        ['Organization', m.organization_name],
        ['Job Location', m.job_location],
      ],
    },
    {
      title: 'Location',
      rows: [
        ['City', m.city_living_in],
        ['State', m.state_living_in],
        ['Country', m.country_living_in],
        ['Native Place', m.native_place],
      ],
    },
    {
      title: 'Family Details',
      description: m.about_family,
      rows: [
        ['Family Type', m.family_type],
        ['Family Status', m.family_status],
        ['Father Occupation', m.father_occupation],
        ['Mother Occupation', m.mother_occupation],
        ['Brothers', m.no_of_brothers],
        ['Sisters', m.no_of_sisters],
      ],
    },
    {
      title: 'Lifestyle',
      description: first(m.about_lifestyle, m.lifestyle_about),
      rows: [
        ['Diet', first(m.diet, m.dietary_habits, m.eating_habits)],
        ['Smoking', first(m.is_smoking, m.smoking)],
        ['Drinking', first(m.is_drinking, m.drinking)],
        ['Hobbies', m.hobbies],
        ['Interests', m.interests],
      ],
    },
    {
      title: 'Partner Preferences',
      description: first(
        m.about_my_partner,
        m.partner_preference,
        m.partner_preferences_about,
      ),
      rows: [
        ['Age From', first(m.partner_age_from, m.partner_age_min)],
        ['Age To', first(m.partner_age_to, m.partner_age_max)],
        ['Preferred Height', m.partner_height],
        ['Preferred Marital Status', m.partner_marital_status],
        ['Preferred Religion', m.partner_religion],
        ['Preferred Caste', first(m.partner_cast, m.partner_caste)],
        ['Preferred Country', m.partner_country],
        ['Preferred State', m.partner_state],
        ['Preferred Education', m.partner_education],
        ['Preferred Occupation', m.partner_occupation],
        ['Preferred Diet', m.partner_diet],
      ],
    },
  ];
  return sections
    .map(section => ({
      title: section.title,
      description: display(section.description),
      rows: section.rows
        .map(([label, value]) => ({ label, value: display(value) }))
        .filter(row => row.value),
    }))
    .filter(section => section.description || section.rows.length);
}

// What the interest button shows and does, from getInterestStatus().
// action: 'send' | 'cancel' | null (nothing to do).
export function interestButton(interest) {
  if (!interest?.sent) {
    return { label: 'Send Interest', action: 'send' };
  }
  switch (String(interest.interest?.status)) {
    case '0':
      return { label: 'Cancel Interest', action: 'cancel' };
    case '1':
      return { label: 'Accepted', action: null };
    case '2':
      return { label: 'Interest Rejected', action: null };
    default:
      return { label: 'Interest Sent', action: null };
  }
}

export function shareMessage(member) {
  const name = display(member?.full_name) || 'this member';
  return `View ${name} on ${brand.name}. Profile ID: ${display(
    member?.profile_id,
  )}. Search this ID in the app.`;
}

export const REPORT_REASONS = [
  'Child safety or exploitation',
  'Suspected underage member',
  'Fake or misleading profile',
  'Inappropriate content',
  'Harassment or abusive behaviour',
  'Spam or scam',
  'Other',
];

// Field errors for the report form ({} when it can be sent).
export function validateReport({ name, email, reason, details }) {
  const errors = {};
  if (!display(name)) {
    errors.name = 'Enter your name.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(display(email))) {
    errors.email = 'Enter a valid email address.';
  }
  if (!reason) {
    errors.reason = 'Choose a reason.';
  }
  if (!display(details)) {
    errors.details = 'Tell us what happened.';
  }
  return errors;
}
