import {
  accountStatus,
  isVerifiedMember,
  matchPercent,
  memberAge,
  memberLocation,
  mergeProfiles,
  nearbySubtitle,
  planLabel,
  TABS,
  visibleProfiles,
} from '../src/screens/home/discoverFeed';

test('every tab has a heading; Near Me names the member city', () => {
  expect(TABS.map(tab => tab.title)).toEqual([
    'Matches for You',
    'Recently Joined',
    'Verified Profiles',
    'Near Me',
  ]);
  TABS.filter(tab => tab.id !== 'nearby').forEach(tab =>
    expect(tab.subtitle).toBeTruthy(),
  );
  expect(nearbySubtitle({ city_living_in: ' Palampur ' })).toBe(
    'Members in Palampur, then nearby towns',
  );
  expect(nearbySubtitle({ city_living_in: '' })).toBe(
    'Members in your city, then nearby towns',
  );
  expect(nearbySubtitle(null)).toBe('Members in your city, then nearby towns');
});
import { memberPhotoUrl } from '../src/config/images';
import { API_CONFIG } from '../src/config/env';

test('mergeProfiles appends and drops duplicates and members without an id', () => {
  expect(
    mergeProfiles([{ id: 1 }, { id: 2 }], [{ id: 2 }, { id: 3 }, {}]).map(
      m => m.id,
    ),
  ).toEqual([1, 2, 3]);
});

test('visibleProfiles hides shortlisted and interacted members', () => {
  const profiles = [
    { id: 1, is_shortlisted: false, interest_status: null },
    { id: 2, is_shortlisted: true, interest_status: null },
    { id: 3, is_shortlisted: false, interest_status: '0' },
    { id: 4 },
    { id: 5, interest_status: '' },
  ];
  // By the API's fields alone.
  expect(visibleProfiles(profiles).map(m => m.id)).toEqual([1, 4, 5]);

  // By the state given (the session's relations over the API's fields).
  const stateFor = member => ({
    shortlisted: member.id === 4,
    interestStatus: member.id === 3 ? null : member.id === 5 ? '0' : null,
  });
  expect(visibleProfiles(profiles, stateFor).map(m => m.id)).toEqual([1, 2, 3]);

  // Members held while their card animates stay.
  expect(
    visibleProfiles(profiles, stateFor, new Set(['4'])).map(m => m.id),
  ).toEqual([1, 2, 3, 4]);
});

test('memberAge prefers age and otherwise uses the birth date', () => {
  const today = new Date(2026, 11, 12);
  expect(memberAge({ age: 29 }, today)).toBe('29');
  expect(memberAge({ birth_date_time: '2000-12-13 10:00:00' }, today)).toBe(
    '25',
  );
  expect(memberAge({ birth_date_time: '2000-12-12' }, today)).toBe('26');
  // Every stored time form: only the date part counts.
  expect(memberAge({ birth_date_time: '2000-04-04 10:30 AM' }, today)).toBe(
    '26',
  );
  expect(memberAge({ birth_date_time: '2000-12-13T22:30:00' }, today)).toBe(
    '25',
  );
  expect(memberAge({ birth_date_time: '2015-01-01' }, today)).toBeNull();
  expect(memberAge({ birth_date_time: 'nope' }, today)).toBeNull();
  expect(memberAge({}, today)).toBeNull();
});

test('memberLocation joins city and state without repeats', () => {
  expect(
    memberLocation({ city_living_in: 'Shimla', state_living_in: 'HP' }),
  ).toBe('Shimla, HP');
  expect(
    memberLocation({ city_living_in: 'Delhi', state_living_in: 'Delhi' }),
  ).toBe('Delhi');
  expect(memberLocation({ state_living_in: ' HP ' })).toBe('HP');
  expect(memberLocation({})).toBe('');
  // An old form's unpicked choice is not a place.
  expect(
    memberLocation({
      city_living_in: 'Select City',
      state_living_in: 'Himachal Pradesh',
    }),
  ).toBe('Himachal Pradesh');
  expect(
    memberLocation({
      city_living_in: ' select city ',
      state_living_in: 'Select State',
    }),
  ).toBe('');
  expect(nearbySubtitle({ city_living_in: 'Select City' })).toBe(
    'Members in your city, then nearby towns',
  );
});

test('isVerifiedMember reads member_type or a verified flag', () => {
  expect(isVerifiedMember({ member_type: 'Verified' })).toBe(true);
  expect(isVerifiedMember({ is_verified: 'yes' })).toBe(true);
  expect(isVerifiedMember({ member_type: 'Free' })).toBe(false);
});

test('matchPercent shows 50–100% on the Matches tab only', () => {
  expect(matchPercent({ match_percentage: 86.6 }, 'matches')).toBe(87);
  expect(matchPercent({ match_percentage: 50 }, 'matches')).toBe(50);
  expect(matchPercent({ match_percentage: 49 }, 'matches')).toBeNull();
  expect(matchPercent({ match_percentage: '' }, 'matches')).toBeNull();
  expect(matchPercent({ match_percentage: 90 }, 'recent')).toBeNull();
});

test('planLabel and accountStatus describe the signed-in member', () => {
  expect(planLabel({ plan_name: ' Gold ' })).toBe('Gold');
  expect(planLabel({ plan_id: '0' })).toBe('No plan');
  expect(planLabel({})).toBe('Plan unavailable');
  expect(accountStatus({ active: true })).toEqual({
    text: 'Account active',
    tone: 'success',
  });
  expect(accountStatus({ active: false })).toEqual({
    text: 'Account inactive',
    tone: 'error',
  });
  expect(accountStatus(null)).toEqual({
    text: 'Checking account...',
    tone: 'muted',
  });
  expect(accountStatus('failed')).toEqual({
    text: 'Account status unavailable',
    tone: 'muted',
  });
});

test('memberPhotoUrl builds website photo URLs and rejects paths', () => {
  // The website beside the API (whatever env.js points at).
  const site = API_CONFIG.baseURL.replace(/\/api\/v1\/?$/, '');
  expect(memberPhotoUrl('a b.jpg')).toBe(`${site}/photos/photo/a%20b.jpg`);
  expect(memberPhotoUrl('https://cdn.example/x.jpg')).toBe(
    'https://cdn.example/x.jpg',
  );
  expect(memberPhotoUrl('../x.jpg')).toBeNull();
  expect(memberPhotoUrl('  ')).toBeNull();
  expect(memberPhotoUrl(null)).toBeNull();
});
