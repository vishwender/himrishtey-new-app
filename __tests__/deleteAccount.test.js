import {
  DELETE_REASONS,
  MAX_REASON_LENGTH,
  OTHER_REASON,
  deletionReason,
  pendingRequest,
  requestStatus,
  requestView,
  validateDeletion,
} from '../src/screens/account/deleteAccount';
import { brand } from '../src/theme';

test('reasons name the brand and end with Other', () => {
  expect(DELETE_REASONS).toContain(`Not using ${brand.name} anymore`);
  expect(DELETE_REASONS.at(-1)).toBe(OTHER_REASON);
});

test('status labels', () => {
  expect(requestStatus(0)).toBe('Pending');
  expect(requestStatus('1')).toBe('Approved');
  expect(requestStatus(2)).toBe('Rejected');
  expect(requestStatus(7)).toBe('Unknown');
  expect(requestStatus(undefined)).toBe('Unknown');
});

test('finds the pending request', () => {
  expect(pendingRequest(null)).toBeNull();
  expect(pendingRequest([{ id: 2, status: 2 }])).toBeNull();
  expect(
    pendingRequest([
      { id: 3, status: 1 },
      { id: 2, status: '0' },
    ]),
  ).toEqual({ id: 2, status: '0' });
});

test('the reason sent: picked reason, or Other details', () => {
  expect(deletionReason('Privacy concerns', 'ignored')).toBe(
    'Privacy concerns',
  );
  expect(deletionReason(OTHER_REASON, '  Moving abroad  ')).toBe(
    'Moving abroad',
  );
  expect(deletionReason(OTHER_REASON, '   ')).toBe('Other');
  expect(deletionReason(OTHER_REASON, undefined)).toBe('Other');
});

test('checks a reason, its length and the confirmation', () => {
  expect(validateDeletion({ reason: '', confirmed: false })).toEqual({
    reason: 'Please select your reason for leaving.',
    confirmed: 'Please confirm that you want to request deletion.',
  });
  expect(
    validateDeletion({
      reason: OTHER_REASON,
      details: 'x'.repeat(MAX_REASON_LENGTH + 1),
      confirmed: true,
    }),
  ).toEqual({ details: 'Please keep this under 5,000 characters.' });
  expect(
    validateDeletion({
      reason: OTHER_REASON,
      details: 'x'.repeat(MAX_REASON_LENGTH),
      confirmed: true,
    }),
  ).toEqual({});
  expect(
    validateDeletion({ reason: 'Found a partner', confirmed: true }),
  ).toEqual({});
});

test('request view', () => {
  expect(
    requestView({
      id: 9,
      status: 0,
      date: '2026-12-05 15:04:00',
      reason: ' Privacy concerns ',
    }),
  ).toEqual({
    id: 9,
    status: 'Pending',
    date: '5 Dec 2026, 3:04 PM',
    reason: 'Privacy concerns',
  });
  expect(requestView({ id: 1, status: 2, date: null, reason: null })).toEqual({
    id: 1,
    status: 'Rejected',
    date: 'Date unavailable',
    reason: '',
  });
});
