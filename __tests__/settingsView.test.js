import {
  SETTINGS_SECTIONS,
  shareAppMessage,
  validateRating,
  versionLabel,
} from '../src/screens/account/settingsView';

test('sections and what each row does', () => {
  expect(SETTINGS_SECTIONS.map(section => section.title)).toEqual([
    'Account',
    'Notifications',
    'App',
    'About',
    'Account Actions',
  ]);
  const rows = SETTINGS_SECTIONS.flatMap(section => section.rows || []);
  expect(rows.map(row => row.route || row.action || row.page)).toEqual([
    'ProfileVerification',
    'ChangePassword',
    'ProfileVisibility',
    'rate',
    'share',
    'terms',
    'privacy',
    'childSafety',
    'DeleteAccount',
    'logout',
  ]);
  expect(SETTINGS_SECTIONS[1].switches.map(item => item.key)).toEqual([
    'push',
    'lowWallet',
    'membershipExpiry',
  ]);
});

test('share message names the brand and the Play Store listing', () => {
  expect(shareAppMessage()).toBe(
    'Find your life partner on HimRishtey. Download the app: https://play.google.com/store/apps/details?id=com.app.himrishtey',
  );
});

test('version label', () => {
  expect(versionLabel('1.0', '1')).toBe('Version 1.0 (1)');
  expect(versionLabel('1.0', '')).toBe('Version 1.0');
  expect(versionLabel('', '1')).toBe('Version unavailable');
});

test('rating needs 1–5 stars and a comment up to 255 characters', () => {
  expect(validateRating({ rating: 0, description: ' ' })).toEqual({
    rating: 'Please choose from 1 to 5 stars.',
    description: 'Please tell us a little about your rating.',
  });
  expect(validateRating({ rating: 5, description: 'x'.repeat(256) })).toEqual({
    description: 'Please keep this under 255 characters.',
  });
  expect(validateRating({ rating: 4, description: 'Nice app' })).toEqual({});
});
