// Display helpers for the Account tab. Pure, unit-tested.

// Profile completion (`profile_completed`) as a whole percentage, 0–100.
export function completionPercent(member) {
  const value = Number(member?.profile_completed);
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.round(Math.max(0, Math.min(100, value)));
}

// The relationship manager card, from the profile's `relationship_manager`
// ({name, contact_number} or null when none is assigned; missing when the
// profile has not said yet).
export function relationshipManager(manager) {
  const name = typeof manager?.name === 'string' ? manager.name.trim() : '';
  if (name) {
    const contact =
      typeof manager.contact_number === 'string'
        ? manager.contact_number.trim()
        : '';
    return { name, contact: contact || 'Contact number not available' };
  }
  return {
    name: '',
    empty:
      manager === null
        ? 'No relationship manager assigned yet.'
        : 'Relationship manager details are not available yet.',
  };
}

// The Account tab's link sections, in the old app's order. `route` is the
// screen a row opens; rows without one are not built yet and show
// "Coming soon". `icon` names a lucide icon (see AccountScreen).
export const ACCOUNT_SECTIONS = [
  {
    title: 'My Profile',
    rows: [
      {
        key: 'edit',
        icon: 'edit',
        title: 'Edit Profile',
        subtitle: 'Update your matrimonial profile',
        route: 'EditProfile',
      },
      {
        key: 'verification',
        icon: 'verified',
        title: 'Profile Verification',
        subtitle: 'Verify your registered mobile number',
        route: 'ProfileVerification',
      },
      {
        key: 'photos',
        icon: 'camera',
        title: 'My Photos',
        subtitle: 'Take, choose and upload photos',
      },
      {
        key: 'password',
        icon: 'lock',
        title: 'Change Password',
        subtitle: 'Update your account password',
        route: 'ChangePassword',
      },
    ],
  },
  {
    title: 'Membership',
    rows: [
      {
        key: 'membership',
        icon: 'crown',
        title: 'My Membership',
        subtitle: 'Current plan, activation and expiry dates',
        route: 'Membership',
      },
      {
        key: 'wallet',
        icon: 'wallet',
        title: 'My Wallet',
        subtitle: 'Wallet balance and transactions',
        route: 'Wallet',
      },
      {
        key: 'plans',
        icon: 'crown',
        title: 'Membership Plans',
        subtitle: 'Explore and buy membership plans',
        route: 'MembershipPlans',
      },
    ],
  },
  {
    title: 'Account Settings',
    rows: [
      {
        key: 'visibility',
        icon: 'eye',
        title: 'Profile Visibility',
        subtitle: 'Show or hide your matrimonial profile',
        route: 'ProfileVisibility',
      },
      {
        key: 'delete',
        icon: 'delete',
        title: 'Delete Account',
        subtitle: 'Request account deletion',
        route: 'DeleteAccount',
      },
    ],
    logout: true,
  },
];
