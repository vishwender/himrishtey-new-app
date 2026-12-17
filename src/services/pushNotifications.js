// Push notifications (Firebase Cloud Messaging), app side.
//
// Firebase needs android/app/google-services.json; without it the native
// app is not set up, isPushAvailable() is false and everything here does
// nothing. Messages are shown by Android when the app is in the
// background; while it is open, showForegroundNotification draws them with
// Notifee (Firebase does not). A message's `data.type` (set by the backend)
// says which screen a tap opens (pushRoute).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PermissionsAndroid, Platform } from 'react-native';
import { getApps } from '@react-native-firebase/app';
import {
  AuthorizationStatus,
  deleteToken,
  getMessaging,
  getToken,
  requestPermission,
} from '@react-native-firebase/messaging';
import notifee, { AndroidImportance } from '@notifee/react-native';

export const PUSH_CHANNEL_ID = 'general';

// Which screen a tapped notification opens, from its data:
// {type, profile_id}. Returns {name, params} or null (just open the app).
export function pushRoute(data) {
  const type = String(data?.type ?? '').trim();
  const profileId = String(data?.profile_id ?? '').trim();
  switch (type) {
    case 'interest_received':
      return { name: 'ActivityInterests', params: { direction: 'received' } };
    case 'interest_accepted':
    case 'interest_rejected':
      return { name: 'ActivityInterests', params: { direction: 'sent' } };
    case 'profile_viewed':
      return { name: 'ActivityProfiles', params: { section: 'viewed_you' } };
    case 'contact_viewed':
    case 'profile_liked':
      return profileId
        ? { name: 'MemberProfile', params: { profileId } }
        : null;
    case 'membership_expiry':
      return { name: 'Membership', params: undefined };
    case 'low_wallet':
      return { name: 'Wallet', params: undefined };
    default:
      return null;
  }
}

// Whether push is on for an account (Settings' switch), saved on the phone.
// On unless turned off.
const prefKey = memberId => `pushEnabled:${memberId}`;

export async function loadPushEnabled(memberId) {
  try {
    return (await AsyncStorage.getItem(prefKey(memberId))) !== 'false';
  } catch {
    return true;
  }
}

export async function savePushEnabled(memberId, enabled) {
  await AsyncStorage.setItem(prefKey(memberId), enabled ? 'true' : 'false');
}

// True when Firebase is set up in this build (google-services.json).
export function isPushAvailable() {
  try {
    return getApps().length > 0;
  } catch {
    return false;
  }
}

// Asks to show notifications (Android 13+ asks the member; older versions
// allow them). Returns true when allowed.
export async function requestPushPermission() {
  if (Platform.OS === 'android' && Platform.Version >= 33) {
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    if (result !== PermissionsAndroid.RESULTS.GRANTED) {
      return false;
    }
  }
  const status = await requestPermission(getMessaging());
  return (
    status === AuthorizationStatus.AUTHORIZED ||
    status === AuthorizationStatus.PROVISIONAL
  );
}

export function getDeviceToken() {
  return getToken(getMessaging());
}

// Forgets this phone's token at Firebase, so nothing reaches it until a new
// one is made.
export async function forgetDeviceToken() {
  await deleteToken(getMessaging());
}

let channelReady = null;
function ensureChannel() {
  if (!channelReady) {
    channelReady = notifee
      .createChannel({
        id: PUSH_CHANNEL_ID,
        name: 'Notifications',
        importance: AndroidImportance.HIGH,
      })
      .catch(error => {
        channelReady = null;
        throw error;
      });
  }
  return channelReady;
}

// Creates the app's channel when the app starts, so pushes that arrive
// while it is closed use it (with its banner) instead of Firebase's
// "Miscellaneous" fallback. Failures are ignored: the next foreground
// push tries again.
export function preparePushChannel() {
  ensureChannel().catch(() => {});
}

// Shows a message that arrived while the app is open. Tapping it is
// reported to Notifee's event handlers with its data; its id is the
// message id, which the bell's unread list uses.
export async function showForegroundNotification(message) {
  const title = message?.notification?.title || message?.data?.title;
  const body = message?.notification?.body || message?.data?.body;
  if (!title && !body) {
    return;
  }
  const channelId = await ensureChannel();
  await notifee.displayNotification({
    ...(message?.messageId ? { id: String(message.messageId) } : {}),
    title,
    body,
    data: message?.data || {},
    android: {
      channelId,
      smallIcon: 'ic_launcher',
      pressAction: { id: 'default' },
    },
  });
}
