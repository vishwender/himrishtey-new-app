// Display helpers for the Account tab. Pure, unit-tested.

// Profile completion (`profile_completed`) as a whole percentage, 0–100.
export function completionPercent(member) {
  const value = Number(member?.profile_completed);
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.round(Math.max(0, Math.min(100, value)));
}

// When relationship managers can be reached (shown on the manager card; the
// API has no hours, so this is the same for every manager).
export const MANAGER_HOURS = 'Available Mon - Sat, 9 AM - 6 PM';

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
    return {
      name,
      contact: contact || 'Contact number not available',
      phone: contact,
    };
  }
  return {
    name: '',
    empty:
      manager === null
        ? 'No relationship manager assigned yet.'
        : 'Relationship manager details are not available yet.',
  };
}

// Links for the manager's number: the dialer (`tel:`, the number filled in,
// not called) and a WhatsApp chat (`wa.me` needs the country code: a
// 10-digit number gets India's 91, an 11-digit one starting with 0 drops the
// 0 first, anything else is used as it is). Null when there is no number.
export function managerLinks(phone) {
  const raw = String(phone || '').trim();
  const digits = raw.replace(/\D/g, '');
  if (!digits) {
    return null;
  }
  let whatsapp = digits;
  if (digits.length === 10) {
    whatsapp = `91${digits}`;
  } else if (digits.length === 11 && digits.startsWith('0')) {
    whatsapp = `91${digits.slice(1)}`;
  }
  return {
    call: `tel:${raw.startsWith('+') ? '+' : ''}${digits}`,
    whatsapp: `https://wa.me/${whatsapp}`,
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
        key: 'photos',
        icon: 'camera',
        title: 'My Photos',
        subtitle: 'Take, choose and upload photos',
        route: 'MyPhotos',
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
        icon: 'layers',
        title: 'Membership Plans',
        subtitle: 'Explore and buy membership plans',
        route: 'MembershipPlans',
      },
    ],
  },
  {
    title: 'Settings',
    rows: [
      {
        key: 'settings',
        icon: 'settings',
        title: 'Settings',
        subtitle: 'Verification, password, visibility, reminders and more',
        route: 'Settings',
      },
    ],
    // Log out follows the rows, below Delete Account.
    logout: true,
  },
];
