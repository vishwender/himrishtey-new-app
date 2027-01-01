import AsyncStorage from '@react-native-async-storage/async-storage';

// How long Later hides the update pop-up. A newer build asks again at once.
export const LATER_FOR = 3 * 24 * 60 * 60 * 1000;

const LATER_KEY = 'updateLater';

function buildNumber(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

// What this app's build needs, from getAppVersion's {latest_build,
// minimum_build}: 'required' (below the minimum), 'available' (below the
// latest) or null. Anything missing or unreadable asks for nothing, so a
// mistake never locks a member out; nor does a minimum above the latest,
// which nobody could install.
export function updateStatus(version, currentBuild) {
  const current = buildNumber(currentBuild);
  const latest = buildNumber(version?.latest_build);
  const minimum = buildNumber(version?.minimum_build);
  if (current === null || latest === null || current >= latest) {
    return null;
  }
  return minimum !== null && minimum <= latest && current < minimum
    ? 'required'
    : 'available';
}

// Whether the member chose Later for this latest build less than LATER_FOR
// ago (a phone clock set back does not hide it for longer).
export async function isPutOff(latestBuild, now = Date.now()) {
  try {
    const later = JSON.parse(await AsyncStorage.getItem(LATER_KEY));
    const age = now - later?.at;
    return (
      later?.build === buildNumber(latestBuild) && age >= 0 && age < LATER_FOR
    );
  } catch {
    return false;
  }
}

export async function putOff(latestBuild, now = Date.now()) {
  await AsyncStorage.setItem(
    LATER_KEY,
    JSON.stringify({ build: buildNumber(latestBuild), at: now }),
  );
}
