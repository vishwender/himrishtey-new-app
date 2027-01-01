// Pure helpers for MemberProfileScreen. No React here, so they are
// unit-tested directly.
import { interestAction } from '../../components/home/memberActions';
import { brand } from '../../theme';
import { placeName } from '../home/discoverFeed';
// A cycle (myProfile imports display from here) that is safe: both only
// call each other's functions, never while loading.
import { myProfileSections } from './myProfile';

// Trimmed text, or '' for null, undefined, blank and the strings
// "null"/"undefined" some legacy rows hold.
export function display(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const text = String(value).trim();
  return text === 'null' || text === 'undefined' ? '' : text;
}

export function profileLocation(member) {
  const parts = [
    member?.city_living_in,
    member?.state_living_in,
    member?.country_living_in,
  ]
    .map(value => placeName(display(value)))
    .filter(Boolean);
  return [...new Set(parts)].join(', ');
}

const DAY_MS = 24 * 60 * 60 * 1000;

// The member profile's last-seen pill in Profile Highlights, from
// search/profile's `last_active_date` ('YYYY-MM-DD', the day in India time
// the member last used the app, or logged in on the old apps), counted in
// calendar days on the phone. Rough on purpose: the stored time is not
// shown. `{label, tone, today}`: tone 'recent' (today or yesterday, green)
// or 'week' (2 to 29 days, gold); `today` pulses the pill's dot. null (no
// pill) when there is no date, it cannot be read, or it is 30 days or more
// ago: old dates are often only the last login on the old apps, which keep
// members signed in, so "over a month ago" would wrongly mark active members
// as inactive. A date after today (a phone clock behind India's) counts as
// today.
export function lastSeenInfo(date, now = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(display(date));
  if (!match) {
    return null;
  }
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  ];
  const seen = new Date(year, month, day);
  if (seen.getMonth() !== month || seen.getDate() !== day) {
    return null;
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Rounded, as a day across a clock change is not exactly 24 hours.
  const days = Math.round((today - seen) / DAY_MS);
  if (days <= 0) {
    return { label: 'Active today', tone: 'recent', today: true };
  }
  if (days === 1) {
    return { label: 'Active yesterday', tone: 'recent', today: false };
  }
  if (days < 7) {
    return { label: `Active ${days} days ago`, tone: 'week', today: false };
  }
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return {
      label: `Active ${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`,
      tone: 'week',
      today: false,
    };
  }
  return null;
}

// Said in the member profile's About Me card when the member wrote nothing.
export const ABOUT_ME_EMPTY =
  'This member has not added anything about themselves yet.';

// Detail sections, in screen order: My Profile's sections (the same fields
// and formatting) without Contact Details, which ContactDetails unlocks,
// keeping only rows with a value and sections with a description or at
// least one row. About Me always stays (first), with `emptyText` when the
// member wrote nothing. search/profile/{id} sends what the website's
// profile page shows another member, Partner Preferences included.
export function profileSections(member, age) {
  return myProfileSections(member, age)
    .filter(section => section.key !== 'contact')
    .map(section => ({ ...section, description: display(section.description) }))
    .filter(
      section =>
        section.key === 'about' || section.description || section.rows.length,
    )
    .map(({ key, title, description, rows }) => ({
      key,
      title,
      description,
      rows,
      ...(key === 'about' && !description ? { emptyText: ABOUT_ME_EMPTY } : {}),
    }));
}

// The member at a glance, for the card under the photo: the facts that
// are set, as {key, label, value} (key picks the icon): marital status,
// religion, caste, education and profession. A value stored in lower case
// starts with a capital here.
export function glanceFacts(member) {
  const m = member || {};
  const capital = value => {
    const text = display(value);
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
  return [
    ['marital', 'Marital status', capital(m.marital_status)],
    ['religion', 'Religion', capital(m.religion)],
    ['caste', 'Caste', capital(m.cast)],
    ['education', 'Education', display(m.education)],
    ['profession', 'Profession', capital(m.occupation)],
  ]
    .filter(([, , value]) => value)
    .map(([key, label, value]) => ({ key, label, value }));
}

// Items in rows of `size` (the last row may be shorter).
export function inRows(items, size = 2) {
  const rows = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

// What the interest button shows and does, from getInterestStatus().
// action: 'send' | 'cancel' | null (nothing to do). The same labels as the
// cards' buttons (interestAction).
export function interestButton(interest) {
  if (!interest?.sent) {
    return interestAction(null);
  }
  return interestAction(String(interest.interest?.status ?? 'sent'));
}

// The Share text: name, location (left out when there is none), profile ID
// and the brand, one per line.
export function shareMessage(member) {
  const name = display(member?.full_name) || 'This member';
  const location = profileLocation(member);
  return [
    `${name},`,
    location ? `${location},` : null,
    `Profile ID: ${display(member?.profile_id)}.`,
    brand.name,
  ]
    .filter(Boolean)
    .join('\n');
}

// The reasons a member can report a profile for: the API accepts only
// these (MemberReport::REASONS in the backend).
export const REPORT_REASONS = [
  'Child safety or exploitation',
  'Suspected underage member',
  'Fake or misleading profile',
  'Inappropriate content',
  'Harassment or abusive behaviour',
  'Spam or scam',
  'Other',
];

// The longest report details the API takes.
export const REPORT_DETAILS_MAX = 5000;

// Field errors for the report form ({} when it can be sent).
export function validateReport({ reason, details }) {
  const errors = {};
  if (!reason) {
    errors.reason = 'Choose a reason.';
  }
  if (!display(details)) {
    errors.details = 'Tell us what happened.';
  }
  return errors;
}
