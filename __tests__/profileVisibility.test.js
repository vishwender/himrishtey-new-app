import { visibilityStatus } from '../src/screens/account/profileVisibility';

test('hidden, with the date when it is readable', () => {
  expect(
    visibilityStatus({
      is_hidden: true,
      is_active: true,
      hidden_date: '2026-12-05 10:00:00',
    }),
  ).toMatchObject({ key: 'hidden', label: 'Hidden since 5 Dec 2026' });
  expect(
    visibilityStatus({ is_hidden: true, is_active: false, hidden_date: '' }),
  ).toMatchObject({ key: 'hidden', label: 'Hidden' });
});

test('not hidden but inactive', () => {
  expect(
    visibilityStatus({ is_hidden: false, is_active: false }),
  ).toMatchObject({ key: 'inactive', label: 'Not visible (account inactive)' });
});

test('visible', () => {
  expect(
    visibilityStatus({ is_hidden: false, is_active: true, is_visible: true }),
  ).toMatchObject({ key: 'visible', label: 'Visible' });
  // An unknown active state is not called inactive.
  expect(visibilityStatus({ is_hidden: false })).toMatchObject({
    key: 'visible',
  });
});
