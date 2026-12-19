// Query keys. Every key starts with ['member', memberId], so one account's
// data is never shown to another, and MemberCacheReset can drop all of an
// account's data at once.
export const queryKeys = {
  member: memberId => ['member', String(memberId ?? '')],
  activityStats: memberId => [...queryKeys.member(memberId), 'activityStats'],
  interests: (memberId, direction) => [
    ...queryKeys.member(memberId),
    'interests',
    direction,
  ],
  activityProfiles: (memberId, section) => [
    ...queryKeys.member(memberId),
    'activityProfiles',
    section,
  ],
  discover: (memberId, tabId) => [
    ...queryKeys.member(memberId),
    'discover',
    tabId,
  ],
  // One search's results; `searchId` counts the member's searches, so each
  // press of Search fetches afresh.
  search: (memberId, searchId) => [
    ...queryKeys.member(memberId),
    'search',
    searchId ?? 0,
  ],
  // The dropdown lists (options/registration): the same for every member,
  // but kept under the member like everything else.
  registrationOptions: memberId => [
    ...queryKeys.member(memberId),
    'registrationOptions',
  ],
  // Another member's profile, by its text profile ID.
  memberProfile: (memberId, profileId) => [
    ...queryKeys.member(memberId),
    'memberProfile',
    String(profileId ?? '')
      .trim()
      .toUpperCase(),
  ],
  // The member's interest, shortlist or like (`kind`) towards another
  // member, by the numeric members.id.
  memberRelation: (memberId, otherId, kind) => [
    ...queryKeys.memberRelations(memberId),
    String(otherId ?? ''),
    kind,
  ],
  // All of them (see relations.js).
  memberRelations: memberId => [
    ...queryKeys.member(memberId),
    'memberRelation',
  ],
  // Wallet: its balance, offers and transactions.
  wallet: (memberId, part) => [...queryKeys.member(memberId), 'wallet', part],
  // The signed-in member's own profile (useCurrentMember).
  currentMember: memberId => [...queryKeys.member(memberId), 'currentMember'],
  // My Photos' gallery: {photos, maxPhotos}.
  galleryPhotos: memberId => [...queryKeys.member(memberId), 'galleryPhotos'],
  // Your Membership's recent purchases.
  membershipPurchases: memberId => [
    ...queryKeys.member(memberId),
    'membershipPurchases',
  ],
  // The membership types, and each type's plans.
  membershipTypes: memberId => [
    ...queryKeys.member(memberId),
    'membershipTypes',
  ],
  membershipPlans: (memberId, typeId) =>
    typeId === undefined
      ? [...queryKeys.member(memberId), 'membershipPlans']
      : [...queryKeys.member(memberId), 'membershipPlans', String(typeId)],
  // Account screens: profile visibility and account deletion requests.
  profileVisibility: memberId => [
    ...queryKeys.member(memberId),
    'profileVisibility',
  ],
  deletionRequests: memberId => [
    ...queryKeys.member(memberId),
    'deletionRequests',
  ],
  shortlistCount: memberId => [...queryKeys.member(memberId), 'shortlistCount'],
};

// Whether a query key belongs to `memberId` (see MemberCacheReset).
export function isMemberKey(queryKey, memberId) {
  return (
    Array.isArray(queryKey) &&
    queryKey[0] === 'member' &&
    queryKey[1] === String(memberId ?? '')
  );
}
