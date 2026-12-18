// Settings screen content and checks. Pure, unit-tested.
import {
  LOW_WALLET_BALANCE,
  MEMBERSHIP_WARNING_DAYS,
} from '../../services/reminders';
import { brand } from '../../theme';

export const MAX_RATING_COMMENT = 255;

// Link rows: `route` opens a screen, `action` is handled by the screen
// ('rate', 'share', 'logout'), `page` opens an Information page. `icon`
// names a lucide icon (see SettingsScreen).
export const SETTINGS_SECTIONS = [
  {
    title: 'Account',
    rows: [
      {
        key: 'verification',
        icon: 'verified',
        title: 'Profile Verification',
        subtitle: 'Verify your registered mobile number',
        route: 'ProfileVerification',
      },
      {
        key: 'password',
        icon: 'lock',
        title: 'Change Password',
        subtitle: 'Update your account password',
        route: 'ChangePassword',
      },
      {
        key: 'visibility',
        icon: 'eye',
        title: 'Profile Visibility',
        subtitle: 'Show or hide your matrimonial profile',
        route: 'ProfileVisibility',
      },
    ],
  },
  {
    title: 'Notifications',
    // Switches: push notifications on this phone ('push'), then the in-app
    // reminders (keys of DEFAULT_REMINDER_PREFS).
    switches: [
      {
        key: 'push',
        icon: 'bell',
        title: 'Push notifications',
        subtitle: 'Alerts on this phone, even when the app is closed',
        unavailable: 'Not available in this version of the app yet',
      },
      {
        key: 'lowWallet',
        icon: 'wallet',
        title: 'Low wallet balance',
        subtitle: `When my balance is under ₹${LOW_WALLET_BALANCE}`,
      },
      {
        key: 'membershipExpiry',
        icon: 'calendarClock',
        title: 'Membership expiry',
        subtitle: `In the last ${MEMBERSHIP_WARNING_DAYS} days of my plan`,
      },
    ],
  },
  {
    title: 'App',
    rows: [
      {
        key: 'rate',
        icon: 'star',
        title: 'Rate the App',
        subtitle: 'Tell us what you think',
        action: 'rate',
      },
      {
        key: 'share',
        icon: 'share',
        title: 'Share the App',
        subtitle: 'Invite family and friends',
        action: 'share',
      },
    ],
  },
  {
    title: 'About',
    about: true,
    rows: [
      {
        key: 'terms',
        icon: 'file',
        title: 'Terms & Conditions',
        page: 'terms',
      },
      {
        key: 'privacy',
        icon: 'shield',
        title: 'Privacy Policy',
        page: 'privacy',
      },
      {
        key: 'childSafety',
        icon: 'child',
        title: 'Child Safety Standards',
        page: 'childSafety',
      },
    ],
  },
  {
    title: 'Account Actions',
    rows: [
      {
        key: 'delete',
        icon: 'delete',
        title: 'Delete Account',
        subtitle: 'Request account deletion',
        route: 'DeleteAccount',
        danger: true,
      },
      {
        key: 'logout',
        icon: 'logout',
        title: 'Log out',
        action: 'logout',
        danger: true,
      },
    ],
  },
];

// What Share the App sends.
export function shareAppMessage() {
  return `Find your life partner on ${brand.name}. Download the app: ${brand.links.playStore}`;
}

// "Version 1.0 (1)", or just the version when there is no build number.
export function versionLabel(version, build) {
  const name = String(version ?? '').trim();
  const number = String(build ?? '').trim();
  if (!name) {
    return 'Version unavailable';
  }
  return number ? `Version ${name} (${number})` : `Version ${name}`;
}

// Rate the App's checks, as {field: message}: the API needs a rating 1–5
// and a comment of up to 255 characters.
export function validateRating({ rating, description }) {
  const errors = {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.rating = 'Please choose from 1 to 5 stars.';
  }
  const text = String(description ?? '').trim();
  if (!text) {
    errors.description = 'Please tell us a little about your rating.';
  } else if (text.length > MAX_RATING_COMMENT) {
    errors.description = `Please keep this under ${MAX_RATING_COMMENT} characters.`;
  }
  return errors;
}
