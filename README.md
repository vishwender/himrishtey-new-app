# HimRishtey — new app

React Native CLI app (no Expo), JavaScript (`.js` logic / `.jsx` components), Android first.
It is the successor to `../HimrishteyApp`, with a new design and a new API.

## Stack

| Area | Choice |
| --- | --- |
| Runtime | React Native 0.87.1, React 19.2.3, Hermes, New Architecture |
| Navigation | React Navigation 7 (native stack + bottom tabs), react-native-screens |
| HTTP | axios (`src/api/client.js`): bearer token, 401 sign-out, normalized errors |
| Session storage | react-native-keychain (Keystore/Keychain). Never AsyncStorage for tokens |
| Icons | lucide-react-native + react-native-svg |

## Structure

```text
App.jsx                    providers + navigator
src/
  config/env.js            API base URL and timeout (public values only)
  api/                     client.js plus one module per backend area (authApi.js, ...)
  services/                domain logic (authStorage.js)
  context/AuthContext.jsx  session state: user, loading, signIn, signOut, refreshUser
  navigation/              AppNavigator (auth gate) and MainTabs
  theme/                   colors, spacing/radius, typography (placeholder tokens)
  components/              shared UI (Screen, AppButton, AppTextInput)
  screens/                 auth, home, search, activities, account
__tests__/                 Jest tests
```

## Run

```sh
npm install
npm start                 # Metro
npm run android           # in a second terminal, with an emulator or device connected
npm run lint
npm test -- --runInBand
```

`android/local.properties` (gitignored) points Gradle at `~/Android/Sdk`.

### Local API (DDEV)

`src/config/env.js` points at `https://himrishtey-production.ddev.site:8443/api/v1/`. Over USB run
`adb reverse tcp:8443 tcp:443`. Debug builds trust the DDEV CA for that one hostname only
(`android/app/src/debug/res/xml/debug_network_security_config.xml`). Release builds are unaffected.
If the new API uses another hostname, update both files.

## Release signing

Release tasks fail unless these Gradle properties are set (put them in `~/.gradle/gradle.properties`, never in the repo):
`HIMSHAADI_UPLOAD_STORE_FILE`, `HIMSHAADI_UPLOAD_STORE_PASSWORD`, `HIMSHAADI_UPLOAD_KEY_ALIAS`, `HIMSHAADI_UPLOAD_KEY_PASSWORD`.

## Open decisions

- **Application ID** is `com.app.himrishtey`: this app ships as an update to the Play listing of the live Flutter app.
  It must be signed with that listing's upload key, and its `versionCode` must be higher than the Flutter app's.
- **API**: the Laravel API in `~/Documents/production/gallpakki.com` (`/api/v1`), with `X-App-Code: himrishtey`.
- **Design**: new theme to be built. `src/theme/` holds neutral placeholder tokens; the launcher icon is the RN default.
- **Not yet installed** (old-app features): Razorpay payments, image picker/cropper. Add them when those features are built.
# himrishtey-new-app
