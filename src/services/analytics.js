// Firebase Analytics: the only file that uses @react-native-firebase/analytics.
//
// By the user's choices: release builds only (collection is off in
// firebase.json and turned on here only when !__DEV__), no user ID, no
// advertising ID (off in firebase.json, AD_ID removed in the manifest), and
// events never carry names, numbers, profile IDs or search filter values.
// Everything here does nothing when Firebase is not set up (no
// google-services.json: getApps() is empty) and never throws, so analytics
// cannot break a screen.
import { getApps } from '@react-native-firebase/app';
import {
  getAnalytics,
  logEvent as firebaseLogEvent,
  logScreenView,
  setAnalyticsCollectionEnabled,
} from '@react-native-firebase/analytics';

// Whether this build sends analytics: Firebase set up and a release build.
// `dev` is for tests.
export function isAnalyticsEnabled(dev = __DEV__) {
  if (dev) {
    return false;
  }
  try {
    return getApps().length > 0;
  } catch {
    return false;
  }
}

function analytics() {
  return isAnalyticsEnabled() ? getAnalytics() : null;
}

// Called once at launch (App.jsx): turns collection on in release builds.
export async function startAnalytics() {
  try {
    const instance = analytics();
    if (instance) {
      await setAnalyticsCollectionEnabled(instance, true);
    }
  } catch {
    // Analytics must never break the app.
  }
}

// A screen shown, by its route name ("Discover", "MemberProfile").
export async function logScreen(name) {
  try {
    const instance = analytics();
    if (instance && name) {
      await logScreenView(instance, { screen_name: name, screen_class: name });
    }
  } catch {
    // Ignored, as above.
  }
}

// An event with optional params (numbers and short strings only).
export async function logEvent(name, params) {
  try {
    const instance = analytics();
    if (instance) {
      await firebaseLogEvent(instance, name, params);
    }
  } catch {
    // Ignored, as above.
  }
}
