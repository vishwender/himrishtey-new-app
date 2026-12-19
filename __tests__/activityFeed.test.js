import {
  activityCounts,
  countValue,
  interestDate,
  interestDescription,
  interestsWithStatus,
  statusLabel,
} from '../src/screens/activities/activityFeed';

const ok = value => ({ status: 'fulfilled', value });
const failed = { status: 'rejected', reason: new Error('x') };

test('countValue accepts whole numbers from 0 only', () => {
  expect(countValue(0)).toBe(0);
  expect(countValue('12')).toBe(12);
  expect(countValue(-1)).toBeNull();
  expect(countValue(1.5)).toBeNull();
  expect(countValue(undefined)).toBeNull();
});

test('activityCounts combines stats, interest lists and the shortlist count', () => {
  expect(
    activityCounts([
      ok({
        profile_views: 7,
        contacts_viewed: 2,
        liked_profiles: 4,
        liked_you: 6,
      }),
      ok([{}, {}, {}]),
      ok([{}]),
      ok(5),
    ]),
  ).toEqual({
    counts: {
      viewers: 7,
      contacts: 2,
      likes: 4,
      likedYou: 6,
      received: 3,
      sent: 1,
      shortlisted: 5,
    },
    failed: false,
  });
});

test('activityCounts keeps what loaded when a call fails', () => {
  const result = activityCounts([failed, ok([]), failed, ok(0)]);
  expect(result.failed).toBe(true);
  expect(result.counts).toEqual({
    viewers: null,
    contacts: null,
    likes: null,
    likedYou: null,
    received: 0,
    sent: null,
    shortlisted: 0,
  });
});

test('interest helpers filter, label and describe', () => {
  const list = [
    { id: 1, status: '0' },
    { id: 2, status: 1 },
    { id: 3, status: '2' },
  ];
  expect(interestsWithStatus(list, '1').map(i => i.id)).toEqual([2]);
  expect(statusLabel('2')).toBe('Rejected');
  expect(statusLabel('9')).toBe('Unknown');
  expect(interestDescription({ status: '0' }, 'sent')).toBe('Interest sent');
  expect(interestDescription({ status: '0' }, 'received')).toBe(
    'Interest received',
  );
  expect(interestDescription({ status: '1' }, 'sent')).toBe(
    'Interest accepted',
  );
  expect(interestDate({ received_at: '2026-12-01 10:00:00' })).toBe(
    '2026-12-01',
  );
  expect(interestDate({})).toBe('');
});
