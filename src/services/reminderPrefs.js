import AsyncStorage from '@react-native-async-storage/async-storage';

// Which in-app reminders the member wants (Settings' Notifications), saved
// on the phone per account with AsyncStorage. Preferences only: tokens stay
// in Keychain (authStorage). Both reminders are on unless turned off.
export const DEFAULT_REMINDER_PREFS = {
  lowWallet: true,
  membershipExpiry: true,
};

const storageKey = memberId => `reminderPrefs:${memberId}`;

// Stored JSON → prefs; anything unreadable or missing keeps the default.
export function parseReminderPrefs(raw) {
  let stored = null;
  try {
    stored = raw ? JSON.parse(raw) : null;
  } catch {
    stored = null;
  }
  const prefs = { ...DEFAULT_REMINDER_PREFS };
  Object.keys(prefs).forEach(key => {
    if (typeof stored?.[key] === 'boolean') {
      prefs[key] = stored[key];
    }
  });
  return prefs;
}

// Drops the reminders turned off (ids from buildReminders: 'low-wallet',
// 'membership-<expiry date>').
export function filterReminders(items, prefs) {
  return items.filter(item => {
    if (item.id === 'low-wallet') {
      return prefs?.lowWallet !== false;
    }
    if (String(item.id).startsWith('membership-')) {
      return prefs?.membershipExpiry !== false;
    }
    return true;
  });
}

export async function loadReminderPrefs(memberId) {
  try {
    return parseReminderPrefs(await AsyncStorage.getItem(storageKey(memberId)));
  } catch {
    return { ...DEFAULT_REMINDER_PREFS };
  }
}

export async function saveReminderPrefs(memberId, prefs) {
  await AsyncStorage.setItem(storageKey(memberId), JSON.stringify(prefs));
}
