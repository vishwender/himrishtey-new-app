import * as Keychain from 'react-native-keychain';

// Keychain (iOS) / Keystore (Android) backed. Do not store tokens in AsyncStorage.
const SERVICE = 'com.himrishtey.newapp.auth';

export async function saveSession(token, memberId) {
  await Keychain.setGenericPassword(String(memberId ?? 'member'), token, {
    service: SERVICE,
  });
}

export async function getSessionToken() {
  const credentials = await Keychain.getGenericPassword({ service: SERVICE });
  return credentials ? credentials.password : null;
}

export async function clearSession() {
  await Keychain.resetGenericPassword({ service: SERVICE });
}
