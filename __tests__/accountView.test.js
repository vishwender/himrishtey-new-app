import {
  ACCOUNT_SECTIONS,
  completionPercent,
  relationshipManager,
} from '../src/screens/account/accountView';

test('completion is a whole percentage from 0 to 100', () => {
  expect(completionPercent({ profile_completed: 72 })).toBe(72);
  expect(completionPercent({ profile_completed: '64.6' })).toBe(65);
  expect(completionPercent({ profile_completed: 140 })).toBe(100);
  expect(completionPercent({ profile_completed: -5 })).toBe(0);
  expect(completionPercent({ profile_completed: 'x' })).toBe(0);
  expect(completionPercent(null)).toBe(0);
});

test('relationship manager: assigned, none, or not known yet', () => {
  expect(
    relationshipManager({ name: ' Asha ', contact_number: ' 98765 ' }),
  ).toEqual({
    name: 'Asha',
    contact: '98765',
  });
  expect(relationshipManager({ name: 'Asha', contact_number: null })).toEqual({
    name: 'Asha',
    contact: 'Contact number not available',
  });
  expect(relationshipManager(null)).toEqual({
    name: '',
    empty: 'No relationship manager assigned yet.',
  });
  expect(relationshipManager(undefined)).toEqual({
    name: '',
    empty: 'Relationship manager details are not available yet.',
  });
});

test('only built screens have a route', () => {
  const routes = ACCOUNT_SECTIONS.flatMap(section => section.rows)
    .filter(row => row.route)
    .map(row => row.route);
  expect(routes).toEqual([
    'EditProfile',
    'ProfileVerification',
    'ChangePassword',
    'Membership',
    'Wallet',
    'MembershipPlans',
    'ProfileVisibility',
    'DeleteAccount',
  ]);
  expect(ACCOUNT_SECTIONS.map(section => section.title)).toEqual([
    'My Profile',
    'Membership',
    'Account Settings',
  ]);
});
