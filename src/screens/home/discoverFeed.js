// Pure helpers for the Discover tab (HomeScreen). No React here, so they
// are unit-tested directly.
import { membershipName } from '../membership/membershipFeed';

export const PAGE_SIZE = 10;

// Categories, in tab order. `section` is the API's section name; `title`
// and `subtitle` head the feed (the subtitle says how the API picks the
// list; Near Me's comes from nearbySubtitle, as it names the member's city).
export const TABS = [
  {
    id: 'matches',
    section: 'matches',
    title: 'Matches for You',
    subtitle: 'Ranked by your partner preferences and your city',
    short: 'Matches',
  },
  {
    id: 'recent',
    section: 'recently_joined',
    title: 'Recently Joined',
    subtitle: 'Newest members first',
    short: 'Recent',
  },
  {
    id: 'verified',
    section: 'verified',
    title: 'Verified Profiles',
    subtitle: 'Members whose profiles are verified',
    short: 'Verified',
  },
  { id: 'nearby', section: 'nearby', title: 'Near Me', short: 'Near Me' },
];

// Near Me lists members in the member's own city, then in the towns nearest to
// it (search/nearby).
export function nearbySubtitle(user) {
  return `Members in ${placeName(user?.city_living_in) || 'your city'}, then nearby towns`;
}

export function memberKey(member) {
  return String(member?.id ?? member?.profile_id ?? '');
}

// Appends incoming to existing, dropping duplicates and members without an id.
export function mergeProfiles(existing, incoming) {
  const seen = new Set();
  return [...existing, ...incoming].filter(member => {
    const key = memberKey(member);
    if (!key || seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

export function isYes(value) {
  return (
    value === true ||
    value === 1 ||
    ['1', 'yes', 'true'].includes(String(value).trim().toLowerCase())
  );
}

// The feed only shows members you have not acted on yet: not shortlisted
// and no interest either way, by `stateFor(member)` (HomeScreen passes the
// API's fields with this session's relations over them, memberActionState;
// by default the API's fields alone), so
// Undo or a change on the member's profile puts a card back. Members in
// `holding` (a Set of member keys) stay while their card's button animates.
// The API does not filter these out itself.
export function visibleProfiles(
  profiles,
  stateFor = apiActionState,
  holding = new Set(),
) {
  return profiles.filter(member => {
    if (holding.has(memberKey(member))) {
      return true;
    }
    const state = stateFor(member);
    return !state.shortlisted && state.interestStatus === null;
  });
}

// A member's shortlist and interest state as the API sent it.
function apiActionState(member) {
  const status = member?.interest_status;
  return {
    shortlisted: isYes(member?.is_shortlisted),
    interestStatus:
      status === null || status === undefined || status === ''
        ? null
        : String(status),
  };
}

// The API's `age` when sent, otherwise worked out from the date part of
// `birth_date_time` alone: the time after it is stored in several forms
// ("10:30:00", "10:30 AM") that Date cannot all read.
export function memberAge(member, today = new Date()) {
  if (member?.age !== null && member?.age !== undefined && member?.age !== '') {
    return String(member.age);
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(
    String(member?.birth_date_time ?? '').trim(),
  );
  if (!match) {
    return null;
  }
  const [year, month, day] = match.slice(1).map(Number);
  let age = today.getFullYear() - year;
  const thisMonth = today.getMonth() + 1;
  if (thisMonth < month || (thisMonth === month && today.getDate() < day)) {
    age -= 1;
  }
  return age >= 18 && age <= 100 ? String(age) : null;
}

// "City, State" without repeats or blanks.
// A stored place name, trimmed, or '' when there is none: some members have
// an old form's unpicked choice ("Select City", "Select State") stored.
export function placeName(value) {
  const text = value ? String(value).trim() : '';
  return /^select (city|state|country)$/i.test(text) ? '' : text;
}

export function memberLocation(member) {
  const parts = [
    placeName(member?.city_living_in) || placeName(member?.city),
    placeName(member?.state_living_in) || placeName(member?.state),
  ].filter(Boolean);
  return [...new Set(parts)].join(', ');
}

export function isVerifiedMember(member) {
  if (
    String(member?.member_type || '')
      .trim()
      .toLowerCase() === 'verified'
  ) {
    return true;
  }
  return [member?.is_verified, member?.verified, member?.profile_verified].some(
    isYes,
  );
}

// Match percentage to show (rounded), on the Matches tab only, for scores
// from 50 to 100; otherwise null.
export function matchPercent(member, tabId) {
  if (tabId !== 'matches') {
    return null;
  }
  const value = member?.match_percentage;
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const score = Number(value);
  if (!Number.isFinite(score) || score < 50 || score > 100) {
    return null;
  }
  return Math.round(score);
}

// Membership plan for the header menu.
export function planLabel(user) {
  const name =
    typeof user?.plan_name === 'string' ? membershipName(user.plan_name) : '';
  if (name) {
    return name;
  }
  if (user?.plan_id === null || user?.plan_id === undefined) {
    return 'Plan unavailable';
  }
  return String(user.plan_id).trim() === '0' ? 'No plan' : 'Plan unavailable';
}

// The header menu's account check, from the profile query (its state, as
// useQuery gives it): {active} once the profile says (is_active), null
// while it is read and nothing is known yet, 'failed' otherwise (a failed
// read, or a profile without is_active from an older API).
export function accountCheck(query) {
  const active = query?.data?.is_active;
  if (query?.isError && !query?.isFetching) {
    return 'failed';
  }
  if (typeof active === 'boolean') {
    return { active };
  }
  // Never read yet (the menu has just asked), or being read: checking.
  return query?.isFetching || query?.isPending ? null : 'failed';
}

// The account status under the member's name in the header's photo menu (the
// account's own, not the plan's, which My Membership shows), from
// accountCheck: null while checking, 'failed', or {active}.
// Returns {text, tone: 'success' | 'error' | 'muted'}: active and inactive
// show as a green or red pill, the others as grey text.
export function accountStatus(check) {
  if (check === null || check === undefined) {
    return { text: 'Checking account...', tone: 'muted' };
  }
  if (typeof check?.active !== 'boolean') {
    return { text: 'Account status unavailable', tone: 'muted' };
  }
  return check.active
    ? { text: 'Account active', tone: 'success' }
    : { text: 'Account inactive', tone: 'error' };
}
