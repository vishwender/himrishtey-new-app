// Pure helpers for the Discover tab (HomeScreen). No React here, so they
// are unit-tested directly.

export const PAGE_SIZE = 10;

// Categories, in tab order. `section` is the API's section name.
export const TABS = [
  {
    id: 'matches',
    section: 'matches',
    title: 'Matches for You',
    short: 'Matches',
  },
  {
    id: 'recent',
    section: 'recently_joined',
    title: 'Recently Joined',
    short: 'Recent',
  },
  {
    id: 'verified',
    section: 'verified',
    title: 'Verified Profiles',
    short: 'Verified',
  },
  { id: 'nearby', section: 'nearby', title: 'Near Me', short: 'Near Me' },
];

export function createTabState() {
  return {
    profiles: [],
    nextCursor: null,
    loaded: false,
    loading: false,
    loadingMore: false,
    refreshing: false,
    error: '',
    // Which load failed ('initial' | 'more' | 'refresh'), to retry the same.
    errorMode: null,
  };
}

export function createInitialTabStates() {
  return Object.fromEntries(TABS.map(tab => [tab.id, createTabState()]));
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

function isYes(value) {
  return (
    value === true ||
    value === 1 ||
    ['1', 'yes', 'true'].includes(String(value).trim().toLowerCase())
  );
}

// The feed only shows members you have not acted on yet: not shortlisted,
// no interest either way, and not removed in this session (`hidden`, a Set of
// member keys). The API does not filter these out itself.
export function visibleProfiles(profiles, hidden = new Set()) {
  return profiles.filter(
    member =>
      !isYes(member.is_shortlisted) &&
      (member.interest_status === null ||
        member.interest_status === undefined) &&
      !hidden.has(memberKey(member)),
  );
}

export function memberAge(member, today = new Date()) {
  if (member?.age !== null && member?.age !== undefined && member?.age !== '') {
    return String(member.age);
  }
  if (!member?.birth_date_time) {
    return null;
  }
  const date = new Date(String(member.birth_date_time).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  let age = today.getFullYear() - date.getFullYear();
  if (
    today.getMonth() < date.getMonth() ||
    (today.getMonth() === date.getMonth() && today.getDate() < date.getDate())
  ) {
    age -= 1;
  }
  return age >= 18 && age <= 100 ? String(age) : null;
}

// "City, State" without repeats or blanks.
export function memberLocation(member) {
  const parts = [
    member?.city_living_in || member?.city,
    member?.state_living_in || member?.state,
  ]
    .map(value => (value ? String(value).trim() : ''))
    .filter(Boolean);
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
  const name = typeof user?.plan_name === 'string' ? user.plan_name.trim() : '';
  if (name) {
    return name;
  }
  if (user?.plan_id === null || user?.plan_id === undefined) {
    return 'Plan unavailable';
  }
  return String(user.plan_id).trim() === '0' ? 'No plan' : 'Plan unavailable';
}

// The account status line in the header's photo menu, from the
// getAccountStatus check: null while checking, 'failed', or {active}.
// Returns {text, tone: 'success' | 'error' | 'muted'}.
export function accountStatus(check) {
  if (check === null || check === undefined) {
    return { text: 'Checking account…', tone: 'muted' };
  }
  if (typeof check?.active !== 'boolean') {
    return { text: 'Account status unavailable', tone: 'muted' };
  }
  return check.active
    ? { text: 'Account active', tone: 'success' }
    : { text: 'Account inactive', tone: 'error' };
}
