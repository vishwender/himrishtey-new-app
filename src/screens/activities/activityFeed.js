// Pure helpers for the Activities tab. No React here, so they are
// unit-tested directly.

// Overview tiles, in screen order. `layout` places each one: 'hero' (the
// large card at the top), 'grid' (two a row under "Interests & Matches":
// interests received and sent, likes received and given) or 'row' (a
// full-width row below). `screen`/`params` say where it opens.
export const TILES = [
  {
    key: 'viewers',
    layout: 'hero',
    title: 'Profile Views',
    subtitle: 'People who viewed your profile',
    screen: 'ActivityProfiles',
    params: { section: 'viewed_you' },
  },
  {
    key: 'received',
    layout: 'grid',
    title: 'Interests Received',
    subtitle: 'Incoming requests',
    screen: 'ActivityInterests',
    params: { direction: 'received' },
  },
  {
    key: 'sent',
    layout: 'grid',
    title: 'Interests Sent',
    subtitle: 'Your requests',
    screen: 'ActivityInterests',
    params: { direction: 'sent' },
  },
  {
    key: 'likedYou',
    layout: 'grid',
    title: 'Liked You',
    subtitle: 'Members who liked you',
    screen: 'ActivityProfiles',
    params: { section: 'liked_you' },
  },
  {
    key: 'likes',
    layout: 'grid',
    title: 'Profiles I Liked',
    subtitle: 'Profiles you liked',
    screen: 'ActivityProfiles',
    params: { section: 'liked_profiles' },
  },
  {
    key: 'shortlisted',
    layout: 'row',
    title: 'Shortlisted',
    subtitle: 'Saved matches',
    screen: 'ActivityProfiles',
    params: { section: 'shortlisted' },
  },
  {
    key: 'contacts',
    layout: 'row',
    title: 'Contacts Viewed',
    subtitle: 'Contact details unlocked',
    screen: 'ActivityProfiles',
    params: { section: 'contacts_viewed' },
  },
];

// Profile lists (discover/profiles sections) opened from the overview.
export const SECTIONS = {
  viewed_you: {
    title: 'Viewed My Profile',
    description: 'Viewed your profile',
    empty: 'No one has viewed your profile yet.',
  },
  contacts_viewed: {
    title: 'Contacts Viewed',
    description: 'Contact details unlocked',
    empty: 'You have not unlocked any contacts yet.',
  },
  liked_you: {
    title: 'Liked You',
    description: 'Liked your profile',
    empty: 'No one has liked your profile yet.',
  },
  liked_profiles: {
    title: 'Profiles I Liked',
    description: 'You liked this profile',
    empty: 'You have not liked any profiles yet.',
  },
  shortlisted: {
    title: 'Shortlisted Profiles',
    description: 'Shortlisted profile',
    empty: 'You have not shortlisted any profiles yet.',
  },
};

// A count to show, or null when missing or not a whole number ≥ 0.
export function countValue(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

// Overview counts from Promise.allSettled of
// [getActivityStats, getReceivedInterests, getSentInterests, getShortlistCount].
// A failed call leaves its counts null and sets `failed`.
export function activityCounts([stats, received, sent, shortlist]) {
  const value = result =>
    result?.status === 'fulfilled' ? result.value : null;
  const length = result => {
    const list = value(result);
    return Array.isArray(list) ? list.length : null;
  };
  return {
    counts: {
      viewers: countValue(value(stats)?.profile_views),
      contacts: countValue(value(stats)?.contacts_viewed),
      likes: countValue(value(stats)?.liked_profiles),
      likedYou: countValue(value(stats)?.liked_you),
      received: length(received),
      sent: length(sent),
      shortlisted: countValue(value(shortlist)),
    },
    failed: [stats, received, sent, shortlist].some(
      result => result?.status !== 'fulfilled',
    ),
  };
}

export const INTEREST_TABS = [
  { key: '0', title: 'Pending' },
  { key: '1', title: 'Accepted' },
  { key: '2', title: 'Rejected' },
];

export function statusLabel(status) {
  return (
    INTEREST_TABS.find(tab => tab.key === String(status))?.title || 'Unknown'
  );
}

export function interestsWithStatus(interests, status) {
  return interests.filter(item => String(item.status) === String(status));
}

// Line under an interest card, e.g. "Interest received".
export function interestDescription(item, direction) {
  switch (String(item?.status)) {
    case '0':
      return direction === 'sent' ? 'Interest sent' : 'Interest received';
    case '1':
      return 'Interest accepted';
    case '2':
      return 'Interest rejected';
    default:
      return 'Interest status unavailable';
  }
}

// "YYYY-MM-DD" from sent_at / received_at, or ''.
export function interestDate(item) {
  return String(item?.sent_at || item?.received_at || '').slice(0, 10);
}
