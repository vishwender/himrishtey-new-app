import {
  DEFAULT_REMINDER_PREFS,
  filterReminders,
  loadReminderPrefs,
  parseReminderPrefs,
  saveReminderPrefs,
} from '../src/services/reminderPrefs';

test('parses stored prefs, keeping the default for anything unreadable', () => {
  expect(parseReminderPrefs(null)).toEqual(DEFAULT_REMINDER_PREFS);
  expect(parseReminderPrefs('not json')).toEqual(DEFAULT_REMINDER_PREFS);
  expect(
    parseReminderPrefs('{"lowWallet":false,"membershipExpiry":"no","x":1}'),
  ).toEqual({ lowWallet: false, membershipExpiry: true });
});

test('filters reminders by their kind', () => {
  const items = [
    { id: 'low-wallet' },
    { id: 'membership-2026-12-15' },
    { id: 'other' },
  ];
  expect(filterReminders(items, DEFAULT_REMINDER_PREFS)).toEqual(items);
  expect(
    filterReminders(items, { lowWallet: false, membershipExpiry: true }),
  ).toEqual([{ id: 'membership-2026-12-15' }, { id: 'other' }]);
  expect(
    filterReminders(items, { lowWallet: true, membershipExpiry: false }),
  ).toEqual([{ id: 'low-wallet' }, { id: 'other' }]);
});

test('saves and loads per account', async () => {
  await saveReminderPrefs(7, { lowWallet: false, membershipExpiry: true });
  expect(await loadReminderPrefs(7)).toEqual({
    lowWallet: false,
    membershipExpiry: true,
  });
  expect(await loadReminderPrefs(8)).toEqual(DEFAULT_REMINDER_PREFS);
});
