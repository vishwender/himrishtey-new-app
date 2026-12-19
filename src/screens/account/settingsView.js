// Settings screen content and checks. Pure, unit-tested.
import {
  LOW_WALLET_BALANCE,
  MEMBERSHIP_WARNING_DAYS,
} from '../../services/reminders';
import { brand } from '../../theme';

export const MAX_RATING_COMMENT = 255;

// Settings' rows and switches shake their icon harder than the Account
// tab's and Edit Profile's rows (tapMotion's shakeStrong).
export const SETTINGS_SHAKE = 'shakeStrong';

// Link rows: `route` opens a screen, `action` is handled by the screen
// ('rate', 'share'). `icon`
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
        key: 'visibility',
        icon: 'eye',
        title: 'Profile Visibility',
        subtitle: 'Show or hide your matrimonial profile',
        route: 'ProfileVisibility',
      },
      {
        key: 'password',
        icon: 'lock',
        title: 'Change Password',
        subtitle: 'Update your account password',
        route: 'ChangePassword',
      },
      {
        key: 'delete',
        icon: 'delete',
        title: 'Delete Account',
        subtitle: 'Request account deletion',
        route: 'DeleteAccount',
        danger: true,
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
      {
        key: 'help',
        icon: 'help',
        title: 'Help & Support',
        subtitle: 'Contact us, follow us and policies',
        route: 'Help',
      },
    ],
  },
  {
    title: 'About',
    rows: [
      {
        // Its subtitle is the app's version (see SettingsScreen).
        key: 'about',
        icon: 'about',
        title: `About ${brand.name}`,
        route: 'About',
        showVersion: true,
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
